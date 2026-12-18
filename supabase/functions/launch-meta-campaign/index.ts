/**
 * launch-meta-campaign Edge Function
 *
 * POST { campaign_id, daily_budget_usd?, landing_page_url? }
 *
 * Creates a full Meta Ads funnel (Campaign → AdSet → Creative → Ad) using the
 * user's connected Meta ad account. All objects are created with status=PAUSED
 * so the user can review before going live.
 *
 * Uses OUTCOME_TRAFFIC + LINK_CLICKS optimization which is the most permissive
 * launch path and avoids the lead-form setup required by OUTCOME_LEADS.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
import { META_GRAPH as GRAPH, DEFAULT_COUNTRIES, DEFAULT_AGE_MIN, DEFAULT_AGE_MAX } from '../_shared/config.ts'
import { checkAdCopy, adCopyErrorMessage } from '../_shared/adCopyCheck.ts'
import { isEuDsaTarget, normalizeDsaValue, resolveDsaDefaults, saveDsaPerAccount } from '../_shared/metaDsa.ts'
import { fetchMetaPagePost, fetchPageAccessInfo, updateCampaignWithColumnFallback } from '../_shared/metaPost.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

// ── Meta error helpers ──────────────────────────────────────────────────────
interface MetaErrorBody {
  message?:        string
  type?:           string
  code?:           number
  error_subcode?:  number
  error_user_title?: string
  error_user_msg?:   string
  fbtrace_id?:     string
  error_data?:     unknown
}

function formatMetaError(err: MetaErrorBody | undefined): { msg: string; tokenExpired: boolean; pendingAction: boolean; detail: string } {
  if (!err) return { msg: 'Meta could not complete this request. Please try again.', tokenExpired: false, pendingAction: false, detail: '' }
  const tokenExpired = err.code === 190 || err.code === 102 || err.code === 463
  // code 31 = "pending action required" — Meta has flagged the ad account
  // and requires the owner to verify it manually in Ads Manager. No code fix
  // can bypass this; only the account owner can resolve it.
  // subcode 1359188 = ad account has no valid payment method. Meta refuses to
  // create any campaign (even PAUSED) until one is added in Billing.
  const paymentRequired = err.error_subcode === 1359188
  const pendingAction = err.code === 31 || err.error_subcode === 3858385 || paymentRequired
  const rawCombined = `${err.message ?? ''} ${err.error_user_title ?? ''} ${err.error_user_msg ?? ''} ${JSON.stringify(err.error_data ?? '')}`
  const isDsaError =
    err.error_subcode === 3858081 ||
    /dsa_beneficiary|dsa_payor|no advertiser indicated/i.test(rawCombined)
  // Prefer the user-friendly Meta-provided messages when available
  const userMsg = err.error_user_msg ?? err.error_user_title
  let msg: string
  if (tokenExpired) {
    msg = 'Meta access token expired. Please reconnect your Meta account in Settings.'
  } else if (isDsaError) {
    msg = 'Meta needs the advertiser and payer name for ads shown in the EU.'
  } else if (paymentRequired) {
    msg = 'Meta requires a payment method on this ad account before it will create campaigns, even paused ones. Add one in Meta Billing & payments — nothing is charged while the campaign stays paused.'
  } else if (pendingAction) {
    // Meta's own message (often translated for the account locale) is fine —
    // just prepend a one-line action so the user knows where to go.
    msg = `Verify your account in Meta Ads Manager to continue: ${userMsg ?? err.message ?? ''}`.trim()
  } else {
    msg = userMsg || 'Meta rejected the campaign settings. Please check your ad details and try again.'
  }
  const detail = [
    err.code        ? `code=${err.code}`              : null,
    err.error_subcode ? `subcode=${err.error_subcode}` : null,
    err.fbtrace_id  ? `trace=${err.fbtrace_id}`       : null,
    err.message     ? `raw="${err.message}"`           : null,
    err.error_user_title ? `title="${err.error_user_title}"` : null,
    err.error_user_msg   ? `user_msg="${err.error_user_msg}"` : null,
    err.error_data  ? `data=${JSON.stringify(err.error_data)}` : null,
  ].filter(Boolean).join(' ')
  return { msg, tokenExpired, pendingAction, detail }
}

async function metaPost(path: string, token: string, payload: Record<string, unknown>) {
  const res = await fetch(`${GRAPH}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })
  const body = await res.json().catch(() => ({}))
  return body as Record<string, unknown> & { error?: MetaErrorBody; id?: string }
}

async function metaGet(path: string, token: string) {
  const res = await fetch(`${GRAPH}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const body = await res.json().catch(() => ({}))
  return body as Record<string, unknown> & { error?: MetaErrorBody }
}

async function metaDelete(path: string, token: string): Promise<{ ok: boolean; body: Record<string, unknown> & { error?: MetaErrorBody } }> {
  const res = await fetch(`${GRAPH}${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: MetaErrorBody }
  return { ok: res.ok && !body.error, body }
}

async function deleteMetaObject(id: string, label: string, token: string) {
  const del = await metaDelete(`/${id}`, token).catch((e) => ({
    ok: false,
    body: { error: { message: String(e) } } as Record<string, unknown> & { error?: MetaErrorBody },
  }))
  if (del.ok) return
  console.warn(`Meta DELETE /${id} (${label}) failed, trying status=DELETED:`, del.body.error)
  const soft = await metaPost(`/${id}`, token, { status: 'DELETED' }).catch((e) => ({
    error: { message: String(e) } as MetaErrorBody,
  }))
  if (soft.error) {
    console.error(`Meta orphan cleanup failed for ${label} ${id}:`, soft.error)
  }
}

async function cleanupMetaObjects({
  metaCampaignId,
  adSetId,
  token,
}: {
  metaCampaignId?: string | null
  adSetId?: string | null
  token: string
}) {
  try {
    if (adSetId) await deleteMetaObject(adSetId, 'adset', token)
    if (metaCampaignId) await deleteMetaObject(metaCampaignId, 'campaign', token)
  } catch (e) {
    console.warn('Meta orphan cleanup warning:', e)
  }
}

// ── Validation ──────────────────────────────────────────────────────────────
function isValidHttpUrl(s: unknown): s is string {
  if (typeof s !== 'string' || !s.trim()) return false
  try {
    const u = new URL(s.trim())
    return (u.protocol === 'http:' || u.protocol === 'https:') &&
           !/example\.com$/i.test(u.hostname)
  } catch {
    return false
  }
}

// Meta requires PNG / JPG / GIF (no SVG). Returns true for known-good formats.
function isMetaCompatibleImage(url: string): boolean {
  try {
    const u = new URL(url)
    // Reject anything that obviously won't decode
    if (/\.svg(\?|$)/i.test(u.pathname)) return false
    return true
  } catch { return false }
}

/**
 * HEAD-check that an image URL actually exists + returns a raster MIME type.
 * Prevents Meta from rejecting with subcode 1487833 ("could not be downloaded")
 * when the og:image points to a 404 or to a non-image resource.
 */
async function isImageReachable(url: string): Promise<boolean> {
  try {
    let res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) })
    // Some servers don't support HEAD — fall back to a tiny GET
    if (res.status === 405 || res.status === 501) {
      res = await fetch(url, { signal: AbortSignal.timeout(5000) })
    }
    if (!res.ok) return false
    const ct = res.headers.get('content-type') ?? ''
    // Accept anything that looks like an image (image/png, image/jpeg, image/gif, image/webp)
    return /^image\/(png|jpe?g|gif|webp)/i.test(ct)
  } catch { return false }
}

// Scrape og:image / twitter:image from the landing page so Meta has a real
// raster image to use for the ad. Falls back to null if nothing usable found.
async function scrapePageImage(pageUrl: string): Promise<string | null> {
  try {
    const res = await fetch(pageUrl, {
      headers: { 'User-Agent': 'DigiPromix-Bot/1.0' },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const html = await res.text()
    // og:image, twitter:image, then first <img src>
    const patterns = [
      /<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i,
      /<meta\s+name=["']twitter:image["']\s+content=["']([^"']+)["']/i,
      /<link\s+rel=["']image_src["']\s+href=["']([^"']+)["']/i,
    ]
    for (const re of patterns) {
      const m = html.match(re)
      if (m && m[1] && isMetaCompatibleImage(m[1])) {
        // Resolve relative URLs against the page URL
        try { return new URL(m[1], pageUrl).toString() } catch { /* ignore */ }
      }
    }
    return null
  } catch { return null }
}

// Default fallback image — a generic 1200×630 marketing graphic.
// Replace with your own hosted asset when you have one.
const DEFAULT_AD_IMAGE = 'https://images.unsplash.com/photo-1551434678-e076c223a692?w=1200&h=630&fit=crop&auto=format&q=80'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  let cleanupToken: string | null = null
  let createdMetaCampaignId: string | null = null
  let createdAdSetId: string | null = null

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const adminOnBehalfOf = req.headers.get('x-admin-on-behalf-of')

    // Admin path: bearer = service role + x-admin-on-behalf-of header set.
    // Bypasses user-session lookup so internal functions / cron / curl can launch.
    let user: { id: string } | null = null
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (adminOnBehalfOf && serviceRoleKey && authHeader === `Bearer ${serviceRoleKey}`) {
      user = { id: adminOnBehalfOf }
    } else {
      const userClient = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_ANON_KEY')!,
        { global: { headers: { Authorization: authHeader } } },
      )
      const { data: { user: u }, error: authErr } = await userClient.auth.getUser()
      if (authErr || !u) return json({ error: 'Unauthorized' }, 401)
      user = u
    }

    // Service-role client for privileged DB operations
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    )

    const reqBody = await req.json().catch(() => ({}))
    const {
      campaign_id, daily_budget_usd, landing_page_url, image_url,
      existing_post_id, existing_post, target_countries, target_city, target_radius_km,
      age_min, age_max, objective, dsa_beneficiary, dsa_payor,
    } = reqBody as {
      campaign_id?: string; daily_budget_usd?: number; landing_page_url?: string; image_url?: string
      existing_post_id?: string
      existing_post?: {
        id?: string
        message?: string | null
        full_picture?: string | null
        permalink_url?: string | null
        created_time?: string | null
      }
      target_countries?: string[]; target_city?: string; target_radius_km?: number
      age_min?: number; age_max?: number; objective?: string
      dsa_beneficiary?: string; dsa_payor?: string
    }
    if (!campaign_id) return json({ error: 'campaign_id required' }, 400)
    const existingPostId = typeof existing_post_id === 'string' && existing_post_id.trim()
      ? existing_post_id.trim()
      : null

    // Fetch our campaign
    const { data: campaign, error: campErr } = await admin
      .from('campaigns').select('*').eq('id', campaign_id).eq('user_id', user.id).single()
    if (campErr || !campaign) return json({ error: 'Campaign not found' }, 404)

    // Targeting & objective — request body wins, then stored campaign targeting, then env defaults
    const targetCountries = (Array.isArray(target_countries) && target_countries.length > 0)
      ? target_countries
      : (typeof campaign.target_country === 'string' && campaign.target_country.trim()
          ? [campaign.target_country.trim().toUpperCase()]
          : DEFAULT_COUNTRIES)
    const targetCityRaw = typeof target_city === 'string'
      ? target_city.trim()
      : (typeof campaign.target_city === 'string' ? campaign.target_city.trim() : '')
    const rawRadius = Number(target_radius_km ?? campaign.target_radius_km ?? 25)
    const targetRadiusKm = Number.isFinite(rawRadius) ? Math.min(80, Math.max(17, Math.round(rawRadius))) : 25
    const rawAgeMin = Number(age_min ?? campaign.target_age_min ?? DEFAULT_AGE_MIN)
    const rawAgeMax = Number(age_max ?? campaign.target_age_max ?? DEFAULT_AGE_MAX)
    const targetAgeMin = Number.isFinite(rawAgeMin) ? Math.min(65, Math.max(18, Math.round(rawAgeMin))) : DEFAULT_AGE_MIN
    const targetAgeMax = Number.isFinite(rawAgeMax) ? Math.min(65, Math.max(targetAgeMin, Math.round(rawAgeMax))) : DEFAULT_AGE_MAX
    const ALLOWED_OBJECTIVES = new Set(['OUTCOME_TRAFFIC', 'OUTCOME_AWARENESS', 'OUTCOME_ENGAGEMENT'])
    const rawObjective = String(objective ?? campaign.meta_objective ?? 'OUTCOME_TRAFFIC')
    const metaObjective = ALLOWED_OBJECTIVES.has(rawObjective) ? rawObjective : 'OUTCOME_TRAFFIC'

    if (metaObjective === 'OUTCOME_ENGAGEMENT' && !existingPostId) {
      const msg = 'Engagement objective requires selecting an existing Facebook Page post. Switch the objective to "Traffic — Link clicks" to run a new link ad.'
      await admin.from('campaigns').update({ meta_error: msg }).eq('id', campaign_id)
      return json({ error: msg }, 400)
    }

    if (!existingPostId) {
      const copyProblems = await checkAdCopy(admin, user.id, campaign)
      if (copyProblems.length > 0) {
        const msg = adCopyErrorMessage(copyProblems)
        await admin.from('campaigns').update({ meta_error: msg }).eq('id', campaign_id)
        return json({ error: msg, problems: copyProblems }, 422)
      }
    }

    // Fetch Meta integration
    const { data: integration, error: intErr } = await admin
      .from('ad_integrations').select('*')
      .eq('user_id', user.id).eq('platform', 'meta').eq('is_active', true).single()
    if (intErr || !integration) {
      return json({ error: 'Meta account not connected. Please connect your Meta account in Settings.' }, 400)
    }

    const token     = integration.access_token as string
    cleanupToken    = token
    const accountId = integration.account_id as string   // e.g. act_355298871
    const pageId    = integration.page_id as string | null

    if (!pageId) {
      return json({ error: 'No Facebook Page connected. Please reconnect your Meta account and select a Page.' }, 400)
    }

    // ── Validate inputs before hitting Meta ──────────────────────────────
    const adUrlRaw = landing_page_url ?? campaign.landing_page_url
    if (!existingPostId && !isValidHttpUrl(adUrlRaw)) {
      const msg = 'Landing page URL is missing or invalid. Set a real https:// URL on the campaign before launching.'
      await admin.from('campaigns').update({ meta_error: msg }).eq('id', campaign_id)
      return json({ error: msg }, 400)
    }
    const adUrl = isValidHttpUrl(adUrlRaw) ? adUrlRaw.trim() : ''

    // Daily budget — user provides amount in account currency (not always USD).
    // The Meta API treats this as the smallest currency unit (cents / paise).
    const budgetInput = Number(daily_budget_usd ?? campaign.daily_budget ?? 10)
    if (!Number.isFinite(budgetInput) || budgetInput < 1) {
      const msg = 'Daily budget must be at least 1 unit of the account currency.'
      await admin.from('campaigns').update({ meta_error: msg }).eq('id', campaign_id)
      return json({ error: msg }, 400)
    }

    // Fetch ad account currency so we can give a currency-aware error if
    // Meta later rejects the budget. (The min_daily_budget_* fields were
    // removed from the public Ad Account endpoint in Meta API v19+.)
    const acctInfo = await metaGet(`/${accountId}?fields=currency`, token)
    if (acctInfo.error) {
      const { msg, tokenExpired, pendingAction, detail } = formatMetaError(acctInfo.error)
      console.error('Meta account info failed:', detail, acctInfo.error)
      if (tokenExpired) {
        await admin.from('ad_integrations').update({ is_active: false })
          .eq('user_id', user.id).eq('platform', 'meta')
      }
      await admin.from('campaigns').update({ meta_error: msg, status: 'failed' }).eq('id', campaign_id)
      return json({ error: msg }, tokenExpired ? 401 : (pendingAction ? 409 : 400))
    }
    const currency: string = (acctInfo.currency as string) ?? 'USD'

    // Per-currency known minimum daily budgets (Meta Marketing API docs, 2024).
    // Used both for pre-flight validation and to enrich the post-flight error.
    // Values are in whole units of the currency.
    const CURRENCY_MIN_DAILY: Record<string, number> = {
      USD: 1,    EUR: 1,    GBP: 1,    CAD: 1,    AUD: 1,    NZD: 1,
      JPY: 100,  // JPY has no subunits
      INR: 40,   AED: 4,    SAR: 4,    EGP: 8,    QAR: 4,    KWD: 0.3,
      BRL: 3,    MXN: 20,   ARS: 100,
      ZAR: 15,   NGN: 400,
      TRY: 5,    RUB: 60,   IDR: 14000, MYR: 4, PHP: 50, THB: 30, VND: 23000,
      SGD: 2,    HKD: 8,    TWD: 30,
      CNY: 7,    KRW: 1200,
      CHF: 1,    SEK: 10,   NOK: 10,   DKK: 7,    PLN: 4,    CZK: 23,
    }
    const minDailyWhole = CURRENCY_MIN_DAILY[currency] ?? 1

    if (budgetInput < minDailyWhole) {
      const msg = `Daily budget too small for this ${currency} account. Meta requires at least ${minDailyWhole} ${currency}/day. Provided: ${budgetInput} ${currency}.`
      await admin.from('campaigns').update({ meta_error: msg }).eq('id', campaign_id)
      return json({ error: msg, currency, min_daily: minDailyWhole }, 400)
    }

    // Meta expects budget in smallest currency unit (cents / paise / etc).
    // JPY/KRW/etc. have no subunits — pass the whole-unit amount directly.
    const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'IDR'])
    const dailyBudgetCents = ZERO_DECIMAL_CURRENCIES.has(currency)
      ? Math.round(budgetInput)
      : Math.round(budgetInput * 100)

    if (!campaign.campaign_name || !campaign.headline) {
      const msg = 'Campaign is missing a name or headline. Generate the campaign content first.'
      await admin.from('campaigns').update({ meta_error: msg }).eq('id', campaign_id)
      return json({ error: msg }, 400)
    }

    // ── Resolve EU DSA beneficiary & payor before creating any Meta objects ──
    const needsEuDsa = isEuDsaTarget(targetCountries)
    let resolvedDsaBeneficiary = normalizeDsaValue(dsa_beneficiary)
    let resolvedDsaPayor = normalizeDsaValue(dsa_payor)
    if (needsEuDsa && (!resolvedDsaBeneficiary || !resolvedDsaPayor)) {
      const defaults = await resolveDsaDefaults({ admin, userId: user.id, accountId, token })
      if (!resolvedDsaBeneficiary) resolvedDsaBeneficiary = defaults.beneficiary
      if (!resolvedDsaPayor) resolvedDsaPayor = defaults.payor
    }
    if (needsEuDsa && (!resolvedDsaBeneficiary || !resolvedDsaPayor)) {
      const msg = 'Meta needs the advertiser and payer name for ads shown in the EU.'
      await admin.from('campaigns').update({ meta_error: msg, status: 'failed' }).eq('id', campaign_id)
      return json({ error: msg }, 400)
    }
    if (resolvedDsaBeneficiary && resolvedDsaPayor) {
      await saveDsaPerAccount({
        admin,
        userId: user.id,
        accountId,
        beneficiary: resolvedDsaBeneficiary,
        payor: resolvedDsaPayor,
      })
    }

    // ── 1. Create Campaign with CBO (Campaign Budget Optimization) ───────
    const metaCampaign = await metaPost(`/${accountId}/campaigns`, token, {
      name:                              campaign.campaign_name,
      objective:                         metaObjective,
      status:                            'PAUSED',
      buying_type:                       'AUCTION',
      special_ad_categories:             [],
      daily_budget:                      dailyBudgetCents,     // CBO — budget at campaign level
      bid_strategy:                      'LOWEST_COST_WITHOUT_CAP', // Meta-managed, no bid_amount required
      is_adset_budget_sharing_enabled:   false,                // explicit per Meta requirement (code 4834011)
    })

    if (metaCampaign.error) {
      const { msg, tokenExpired, pendingAction, detail } = formatMetaError(metaCampaign.error)
      console.error('Meta campaign create failed:', detail, metaCampaign.error)
      // Meta's "budget too small" subcode — enrich with our known minimum
      let finalMsg = msg
      if (metaCampaign.error.error_subcode === 2446375) {
        finalMsg = `Daily budget too small. Try at least ${minDailyWhole * 5} ${currency}/day (your account currency is ${currency}).`
      }
      if (tokenExpired) {
        await admin.from('ad_integrations').update({ is_active: false })
          .eq('user_id', user.id).eq('platform', 'meta')
      }
      await admin.from('campaigns').update({ meta_error: finalMsg, status: 'failed' }).eq('id', campaign_id)
      return json({ error: finalMsg, currency, min_daily: minDailyWhole }, tokenExpired ? 401 : (pendingAction ? 409 : 400))
    }

    const metaCampaignId = metaCampaign.id!
    createdMetaCampaignId = metaCampaignId

    // ── 2. Resolve city targeting (with radius) & create Ad Set ──────────
    let geoLocations: Record<string, unknown> = { countries: targetCountries }
    if (targetCityRaw) {
      try {
        const ccParam = targetCountries[0] ? `&country_code=${encodeURIComponent(targetCountries[0])}` : ''
        const cityCandidates = [targetCityRaw]
        if (targetCityRaw.includes(',')) {
          const shortCity = targetCityRaw.split(',')[0].trim()
          if (shortCity && !cityCandidates.includes(shortCity)) cityCandidates.push(shortCity)
        }
        for (const candidate of cityCandidates) {
          const geoSearch = await metaGet(
            `/search?type=adgeolocation&location_types=${encodeURIComponent(JSON.stringify(['city']))}&q=${encodeURIComponent(candidate)}${ccParam}`,
            token,
          )
          const cityList = (geoSearch as { data?: Array<{ key?: string; name?: string }> }).data ?? []
          if (cityList[0]?.key) {
            geoLocations = {
              cities: [{ key: cityList[0].key, radius: targetRadiusKm, distance_unit: 'kilometer' }],
            }
            break
          }
        }
      } catch (e) {
        console.warn('Meta city geolocation lookup failed, falling back to countries:', e)
      }
    }

    const optimizationGoal =
      metaObjective === 'OUTCOME_AWARENESS' ? 'REACH'
      : (metaObjective === 'OUTCOME_ENGAGEMENT' && existingPostId) ? 'POST_ENGAGEMENT'
      : 'LINK_CLICKS'

    const adSetPayload: Record<string, unknown> = {
      name:              `${campaign.campaign_name} – AdSet`,
      campaign_id:       metaCampaignId,
      billing_event:     'IMPRESSIONS',
      optimization_goal: optimizationGoal,
      targeting: {
        geo_locations: geoLocations,
        age_min: targetAgeMin,
        age_max: targetAgeMax,
        // Meta requires this flag explicitly on newer API versions; 0 = keep our targeting as-is
        targeting_automation: { advantage_audience: 0 },
      },
      status: 'PAUSED',
    }
    if (optimizationGoal === 'LINK_CLICKS') {
      adSetPayload.destination_type = 'WEBSITE'
    } else if (optimizationGoal === 'POST_ENGAGEMENT') {
      adSetPayload.destination_type = 'ON_POST'
      adSetPayload.promoted_object = { page_id: pageId }
    }
    if (needsEuDsa) {
      adSetPayload.dsa_beneficiary = resolvedDsaBeneficiary
      adSetPayload.dsa_payor = resolvedDsaPayor
    }

    const adSet = await metaPost(`/${accountId}/adsets`, token, adSetPayload)

    if (adSet.error) {
      const { msg, tokenExpired, pendingAction, detail } = formatMetaError(adSet.error)
      console.error('Meta adset create failed:', detail, adSet.error)
      await cleanupMetaObjects({ metaCampaignId, token })
      if (tokenExpired) {
        await admin.from('ad_integrations').update({ is_active: false })
          .eq('user_id', user.id).eq('platform', 'meta')
      }
      await admin.from('campaigns').update({
        meta_campaign_id: null,
        meta_adset_id:    null,
        meta_ad_id:       null,
        meta_error:       msg,
        status:           'failed',
      }).eq('id', campaign_id)
      return json({ error: msg }, tokenExpired ? 401 : (pendingAction ? 409 : 400))
    }

    const adSetId = adSet.id!
    createdAdSetId = adSetId

    // ── 3 & 4. Create Ad Creative (existing Page post OR new link ad) ──
    const urlTags = `utm_source=facebook&utm_medium=paid_social&utm_campaign=${campaign_id}&utm_content={{ad.id}}`
    let resolvedImage = ''
    let creativePayload: Record<string, unknown>
    let objectStoryId: string | null = null
    let postMessage: string | null = null
    let postImageUrl: string | null = null
    let postPermalink: string | null = null
    let postCreatedTime: string | null = null

    if (existingPostId) {
      objectStoryId = existingPostId.includes('_') ? existingPostId : `${pageId}_${existingPostId}`
      if (existing_post) {
        postMessage = typeof existing_post.message === 'string' ? existing_post.message : null
        postImageUrl = typeof existing_post.full_picture === 'string' ? existing_post.full_picture : null
        postPermalink = typeof existing_post.permalink_url === 'string' ? existing_post.permalink_url : null
        postCreatedTime = typeof existing_post.created_time === 'string' ? existing_post.created_time : null
      } else {
        const { pageToken } = await fetchPageAccessInfo(pageId, token)
        const postData = await fetchMetaPagePost(objectStoryId, pageToken)
        postMessage = typeof postData.message === 'string' ? postData.message : null
        postImageUrl = typeof postData.full_picture === 'string' ? postData.full_picture : null
        postPermalink = typeof postData.permalink_url === 'string' ? postData.permalink_url : null
        postCreatedTime = typeof postData.created_time === 'string' ? postData.created_time : null
      }
      creativePayload = {
        name:            `${campaign.campaign_name} – Creative`,
        url_tags:        urlTags,
        object_story_id: objectStoryId,
      }
    } else {
      async function pickImage(): Promise<string> {
        if (image_url && isValidHttpUrl(image_url) && isMetaCompatibleImage(image_url)) {
          if (await isImageReachable(image_url.trim())) return image_url.trim()
        }
        const scraped = await scrapePageImage(adUrl)
        if (scraped && await isImageReachable(scraped)) return scraped
        return DEFAULT_AD_IMAGE
      }
      resolvedImage = await pickImage()

      const message = (campaign.social_copy ?? campaign.ad_copy ?? campaign.headline) as string
      creativePayload = {
        name:     `${campaign.campaign_name} – Creative`,
        url_tags: urlTags,
        object_story_spec: {
          page_id: pageId,
          link_data: {
            message,
            link:        adUrl,
            name:        campaign.headline,
            description: campaign.offer ?? campaign.ad_copy ?? '',
            picture:     resolvedImage,    // explicit image so Meta doesn't try to auto-scrape SVG/missing
            call_to_action: { type: 'LEARN_MORE', value: { link: adUrl } },
          },
        },
      }
    }

    let creative = await metaPost(`/${accountId}/adcreatives`, token, creativePayload)
    if (creative.error && existingPostId && 'url_tags' in creativePayload) {
      const rawErr = `${creative.error.message ?? ''} ${creative.error.error_user_msg ?? ''}`
      if (/url_tags/i.test(rawErr)) {
        const retryPayload = { ...creativePayload }
        delete retryPayload.url_tags
        creative = await metaPost(`/${accountId}/adcreatives`, token, retryPayload)
      }
    }

    if (creative.error) {
      const { msg, tokenExpired, pendingAction, detail } = formatMetaError(creative.error)
      console.error('Meta creative create failed:', detail, creative.error)
      await cleanupMetaObjects({ metaCampaignId, adSetId, token })
      // 2446496 = image processing failed (wrong format, too small)
      // 1487833 = image could not be downloaded (404, blocked, slow)
      let finalMsg = msg
      if (creative.error.error_subcode === 2446496 || creative.error.error_subcode === 1487833) {
        finalMsg = `Meta could not download or process the ad image (${resolvedImage}). Upload a public PNG/JPG at least 600×600px to your domain (e.g. /og-image.png) or pass image_url explicitly in the launch request.`
      } else if (existingPostId && metaObjective === 'OUTCOME_TRAFFIC') {
        finalMsg = 'This Facebook post does not have an external link, so Meta cannot promote it under the Traffic objective. Switch the objective to Engagement or Awareness, or choose "Create new ad".'
      }
      if (tokenExpired) {
        await admin.from('ad_integrations').update({ is_active: false })
          .eq('user_id', user.id).eq('platform', 'meta')
      }
      await admin.from('campaigns').update({
        meta_campaign_id: null,
        meta_adset_id:    null,
        meta_ad_id:       null,
        meta_error:       finalMsg,
        status:           'failed',
      }).eq('id', campaign_id)
      return json({ error: finalMsg }, tokenExpired ? 401 : (pendingAction ? 409 : 400))
    }

    // ── 4. Create Ad ─────────────────────────────────────────────────────
    const ad = await metaPost(`/${accountId}/ads`, token, {
      name:      campaign.campaign_name,
      adset_id:  adSetId,
      creative:  { creative_id: creative.id },
      status:    'PAUSED',
    })

    if (ad.error) {
      const { msg, tokenExpired, pendingAction, detail } = formatMetaError(ad.error)
      console.error('Meta ad create failed:', detail, ad.error)
      await cleanupMetaObjects({ metaCampaignId, adSetId, token })
      let finalMsg = msg
      if (existingPostId && metaObjective === 'OUTCOME_TRAFFIC' && /link|url|destination|call_to_action|object_story_id|creative/i.test(detail)) {
        finalMsg = 'This Facebook post does not have an external link, so Meta cannot promote it under the Traffic objective. Switch the objective to Engagement or Awareness, or choose "Create new ad".'
      }
      if (tokenExpired) {
        await admin.from('ad_integrations').update({ is_active: false })
          .eq('user_id', user.id).eq('platform', 'meta')
      }
      await admin.from('campaigns').update({
        meta_campaign_id: null,
        meta_adset_id:    null,
        meta_ad_id:       null,
        meta_error:       finalMsg,
        status:           'failed',
      }).eq('id', campaign_id)
      return json({ error: finalMsg }, tokenExpired ? 401 : (pendingAction ? 409 : 400))
    }

    // ── Save IDs & targeting back to our DB ──────────────────────────────
    const dbSavePayload: Record<string, unknown> = {
      meta_campaign_id:       metaCampaignId,
      meta_adset_id:          adSetId,
      meta_ad_id:             ad.id,
      meta_account_id:        accountId,
      meta_creative_source:   existingPostId ? 'existing_post' : 'new_ad',
      meta_post_id:           objectStoryId,
      meta_post_message:      existingPostId ? postMessage : null,
      meta_post_image_url:    existingPostId ? postImageUrl : null,
      meta_post_permalink:    existingPostId ? postPermalink : null,
      meta_post_created_time: existingPostId ? postCreatedTime : null,
      meta_error:             null,
      status:                 'paused',
      channels:               [...new Set([...((campaign.channels as string[]) ?? []), 'meta'])],
      landing_page_url:       adUrl || campaign.landing_page_url || null,
      daily_budget:           budgetInput,
      target_city:            targetCityRaw || null,
      target_country:         targetCountries[0] ?? 'DE',
      target_radius_km:       targetRadiusKm,
      target_age_min:         targetAgeMin,
      target_age_max:         targetAgeMax,
      meta_objective:         metaObjective,
    }
    await updateCampaignWithColumnFallback(admin, campaign_id, dbSavePayload, [
      [
        'meta_account_id', 'meta_creative_source', 'meta_post_id',
        'meta_post_message', 'meta_post_image_url', 'meta_post_permalink', 'meta_post_created_time',
      ],
      ['target_city', 'target_country', 'target_radius_km', 'target_age_min', 'target_age_max', 'meta_objective'],
    ])

    createdMetaCampaignId = null
    createdAdSetId = null

    return json({
      success:              true,
      meta_campaign_id:     metaCampaignId,
      meta_adset_id:        adSetId,
      meta_ad_id:           ad.id,
      meta_account_id:      accountId,
      meta_creative_source: existingPostId ? 'existing_post' : 'new_ad',
      meta_post_id:         objectStoryId,
      message:              'Campaign created on Meta as PAUSED for review. Activate it from your app when ready to spend.',
    })
  } catch (err) {
    if (cleanupToken && (createdMetaCampaignId || createdAdSetId)) {
      await cleanupMetaObjects({ metaCampaignId: createdMetaCampaignId, adSetId: createdAdSetId, token: cleanupToken })
    }
    console.error('launch-meta-campaign error:', err)
    return json({ error: 'Something went wrong while posting to Meta. Please try again.' }, 500)
  }
})
