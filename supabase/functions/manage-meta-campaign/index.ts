/**
 * manage-meta-campaign Edge Function
 *
 * POST { campaign_id, action, daily_budget? }
 * action: "pause" | "enable" | "delete" | "update_budget" | "sync_status"
 *
 * Syncs status/budget/deletion to Meta Marketing API for Campaign, Ad Set,
 * and Ad, then reads back Meta's configured & effective_status before
 * updating DigiPromix's database.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { META_GRAPH as GRAPH } from '../_shared/config.ts'
import { resolveDsaDefaults } from '../_shared/metaDsa.ts'
import {
  fetchMetaPagePost,
  fetchPageAccessInfo,
  normalizeMetaAccountId,
  updateCampaignWithColumnFallback,
} from '../_shared/metaPost.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface MetaErrorObj {
  code?: number
  error_subcode?: number
  message?: string
  error_user_title?: string
  error_user_msg?: string
}

interface MetaIssue {
  error_code?: number
  error_message?: string
  error_summary?: string
  error_type?: string
  level?: string
}

interface MetaAdCreative {
  id?: string
  name?: string
  object_story_id?: string
  effective_object_story_id?: string
  object_story_spec?: {
    page_id?: string
    link_data?: unknown
    photo_data?: unknown
    video_data?: unknown
    template_data?: unknown
  }
  body?: string
  image_url?: string
  thumbnail_url?: string
}

interface MetaNodeReadback {
  id: string
  account_id?: string
  name?: string
  status?: string
  configured_status?: string
  effective_status?: string
  issues_info?: MetaIssue[]
  creative?: MetaAdCreative
}

interface MetaCampaignReadback extends MetaNodeReadback {
  adsets?: { data?: MetaNodeReadback[] }
  ads?: { data?: MetaNodeReadback[] }
  error?: MetaErrorObj
}

const BLOCKED_EFFECTIVE_STATUSES = new Set([
  'PAUSED',
  'CAMPAIGN_PAUSED',
  'ADSET_PAUSED',
  'DISAPPROVED',
  'WITH_ISSUES',
  'PENDING_BILLING_INFO',
  'ARCHIVED',
  'DELETED',
])

const ACCOUNT_STATUS_REASONS: Record<number, string> = {
  2:   'Meta ad account is disabled.',
  3:   'Meta ad account has an unsettled balance or requires a valid payment method.',
  7:   'Meta ad account is pending risk review.',
  8:   'Meta ad account is pending settlement.',
  9:   'Meta ad account is in a grace period — verify billing/account settings in Meta Ads Manager.',
  100: 'Meta ad account is pending closure.',
  101: 'Meta ad account is closed.',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

async function metaGet<T = Record<string, unknown>>(path: string, token: string): Promise<T & { error?: MetaErrorObj }> {
  const res = await fetch(`${GRAPH}${path}`, {
    headers: { 'Authorization': `Bearer ${token}` },
  })
  return res.json()
}

async function metaPost(path: string, token: string, payload: Record<string, unknown>): Promise<Record<string, unknown> & { error?: MetaErrorObj }> {
  const res = await fetch(`${GRAPH}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })
  return res.json()
}

async function metaDelete(path: string, token: string): Promise<Record<string, unknown> & { error?: MetaErrorObj }> {
  const res = await fetch(`${GRAPH}${path}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${token}` },
  })
  return res.json()
}

function isTokenExpired(err?: MetaErrorObj): boolean {
  return err?.code === 190 || err?.code === 102
}

function formatMetaErr(label: string, err?: MetaErrorObj): string {
  if (!err) return `${label}: Unknown Meta API error`
  const parts = [
    err.error_user_title,
    err.error_user_msg || err.message || 'Unknown Meta API error',
  ].filter(Boolean)
  const codeSuffix = err.code ? ` (code ${err.code}${err.error_subcode ? `/${err.error_subcode}` : ''})` : ''
  return `${label}: ${parts.join(' — ')}${codeSuffix}`
}

function formatIssues(label: string, node: MetaNodeReadback): string[] {
  const out: string[] = []
  for (const issue of node.issues_info ?? []) {
    const msg = issue.error_message || issue.error_summary || `Issue code ${issue.error_code ?? 'unknown'}`
    out.push(`${label}: ${msg}`)
  }
  return out
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: { user }, error: authErr } = await userClient.auth.getUser()
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    )

    const body = await req.json()
    const { campaign_id, action, daily_budget } = body as {
      campaign_id?: string
      action?: string
      daily_budget?: number
    }
    if (!campaign_id) return json({ error: 'campaign_id required' }, 400)
    if (!['pause', 'enable', 'delete', 'update_budget', 'sync_status', 'sync_creative'].includes(action ?? '')) {
      return json({ error: 'action must be: pause | enable | delete | update_budget | sync_status | sync_creative' }, 400)
    }

    // Fetch campaign and verify caller is owner or active workspace member
    const { data: campaign, error: campErr } = await admin
      .from('campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single()
    if (campErr || !campaign) return json({ error: 'Campaign not found' }, 404)

    const workspaceUserId = campaign.user_id as string
    if (workspaceUserId !== user.id) {
      const { data: member } = await admin
        .from('business_members')
        .select('id')
        .eq('business_id', workspaceUserId)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .maybeSingle()
      if (!member) return json({ error: 'Campaign not found' }, 404)
    }

    const metaCampaignId = campaign.meta_campaign_id as string | null
    const metaAdsetId    = campaign.meta_adset_id as string | null
    const metaAdId       = campaign.meta_ad_id as string | null

    // Only delete may proceed without a linked Meta campaign.
    // Activate / Pause / Sync / Update Budget must NEVER silently flip DB status without Meta confirmation.
    if (!metaCampaignId) {
      if (action === 'delete') {
        await admin.from('campaigns').delete().eq('id', campaign_id)
        return json({ success: true, message: 'Campaign deleted (no Meta campaign linked)' })
      }
      return json({
        success: false,
        error: 'This campaign is not linked to Meta Ads yet. Post it to Meta Ads before activating, pausing, or syncing.',
      }, 400)
    }

    // Fetch active Meta integration for the workspace
    const { data: integration, error: intErr } = await admin
      .from('ad_integrations')
      .select('*')
      .eq('user_id', workspaceUserId)
      .eq('platform', 'meta')
      .eq('is_active', true)
      .single()
    if (intErr || !integration) {
      return json({
        success: false,
        error: 'Meta account not connected. Please reconnect Facebook in Settings.',
      }, 400)
    }

    const token = integration.access_token as string
    const errors: string[] = []

    const updateCampaignWithFallback = async (patch: Record<string, unknown>) => {
      await updateCampaignWithColumnFallback(admin, campaign_id, patch, [
        ['meta_effective_status'],
        [
          'meta_account_id', 'meta_creative_source', 'meta_post_id',
          'meta_post_message', 'meta_post_image_url', 'meta_post_permalink', 'meta_post_created_time',
        ],
      ])
    }

    const fetchCampaignReadback = () =>
      metaGet<MetaCampaignReadback>(
        `/${metaCampaignId}?fields=id,account_id,name,status,configured_status,effective_status,issues_info,adsets{id,name,status,configured_status,effective_status,issues_info},ads{id,name,status,configured_status,effective_status,issues_info}`,
        token,
      )

    // ── DELETE ────────────────────────────────────────────────────────────────
    if (action === 'delete') {
      if (metaAdId) {
        const r = await metaDelete(`/${metaAdId}`, token)
        if (r.error) {
          if (isTokenExpired(r.error)) {
            await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
            return json({ error: 'Meta token expired. Please reconnect in Settings.' }, 401)
          }
          errors.push(formatMetaErr('Ad', r.error))
        }
      }
      if (metaAdsetId) {
        const r = await metaDelete(`/${metaAdsetId}`, token)
        if (r.error) {
          if (isTokenExpired(r.error)) {
            await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
            return json({ error: 'Meta token expired. Please reconnect in Settings.' }, 401)
          }
          errors.push(formatMetaErr('AdSet', r.error))
        }
      }
      const r = await metaDelete(`/${metaCampaignId}`, token)
      if (r.error) {
        if (isTokenExpired(r.error)) {
          await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
          return json({ error: 'Meta token expired. Please reconnect in Settings.' }, 401)
        }
        errors.push(formatMetaErr('Campaign', r.error))
      }

      await admin.from('campaigns').delete().eq('id', campaign_id)
      if (errors.length > 0) {
        return json({ success: true, warnings: errors, message: 'Deleted from app. Some Meta objects may need manual removal.' })
      }
      return json({ success: true, message: 'Campaign deleted from Meta and app.' })
    }

    // ── UPDATE BUDGET ─────────────────────────────────────────────────────────
    if (action === 'update_budget') {
      if (!daily_budget || daily_budget < 1) {
        return json({ success: false, error: 'daily_budget must be at least 1' }, 400)
      }

      const acctData = await metaGet(`/${metaCampaignId}?fields=daily_budget,status`, token)
      if (acctData.error) {
        if (isTokenExpired(acctData.error)) {
          await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
          return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
        }
        return json({ success: false, error: formatMetaErr('Meta campaign check failed', acctData.error) }, 400)
      }

      const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'IDR'])
      const acctCurrency = (integration.currency as string | null) ?? 'USD'
      const dailyBudgetCents = ZERO_DECIMAL_CURRENCIES.has(acctCurrency)
        ? Math.round(daily_budget)
        : Math.round(daily_budget * 100)

      const updateRes = await metaPost(`/${metaCampaignId}`, token, {
        daily_budget: dailyBudgetCents,
      })
      if (updateRes.error) {
        if (isTokenExpired(updateRes.error)) {
          await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
          return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
        }
        return json({ success: false, error: formatMetaErr('Meta budget update failed', updateRes.error) }, 400)
      }

      await admin.from('campaigns').update({ daily_budget }).eq('id', campaign_id)
      return json({ success: true, message: `Budget updated to ${daily_budget}/day on Meta and in app.` })
    }

    // ── SYNC CREATIVE (detect existing Page post vs AI link ad) ─────────────
    if (action === 'sync_creative') {
      const fullCreativeFields = 'id,name,creative{id,name,object_story_id,effective_object_story_id,object_story_spec,body,image_url,thumbnail_url}'
      const safeCreativeFields = 'id,name,creative{id,name,effective_object_story_id,object_story_spec,body,image_url,thumbnail_url}'
      let usedFields = fullCreativeFields
      let campRes = await metaGet<MetaCampaignReadback>(
        `/${metaCampaignId}?fields=id,account_id,ads{${usedFields}}`,
        token,
      )
      if (campRes.error && /object_story_id|nonexisting field/i.test(campRes.error.message ?? '')) {
        usedFields = safeCreativeFields
        campRes = await metaGet<MetaCampaignReadback>(
          `/${metaCampaignId}?fields=id,account_id,ads{${usedFields}}`,
          token,
        )
      }
      if (campRes.error) {
        if (isTokenExpired(campRes.error)) {
          await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
          return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
        }
        return json({ success: false, error: formatMetaErr('Failed to read creative from Meta', campRes.error) }, 400)
      }

      const ads = campRes.ads?.data ?? []
      let targetAd = ads.find((a) => a.id === metaAdId) ?? ads[0] ?? null
      if (!targetAd && metaAdId) {
        const adRes = await metaGet<MetaNodeReadback>(`/${metaAdId}?fields=${usedFields}`, token)
        if (!adRes.error && adRes.id) targetAd = adRes
      }

      const creative = targetAd?.creative
      const resolvedAccountId = normalizeMetaAccountId(campRes.account_id) ?? (integration.account_id as string | null) ?? null
      const spec = creative?.object_story_spec
      const hasStorySpec = !!(spec && (spec.link_data || spec.photo_data || spec.video_data || spec.template_data))
      const explicitStoryId = typeof creative?.object_story_id === 'string' && creative.object_story_id.trim()
        ? creative.object_story_id.trim()
        : null
      const effectiveStoryId = typeof creative?.effective_object_story_id === 'string' && creative.effective_object_story_id.trim()
        ? creative.effective_object_story_id.trim()
        : null
      const candidateStoryId = explicitStoryId ?? (!hasStorySpec ? effectiveStoryId : null)

      if (candidateStoryId) {
        const pageId = candidateStoryId.includes('_')
          ? candidateStoryId.split('_')[0]
          : ((integration.page_id as string | null) ?? null)
        const pageInfo = pageId
          ? await fetchPageAccessInfo(pageId, token)
          : { pageToken: token, pageName: (integration.page_name as string | null) ?? null, pagePicture: null }
        const postData = await fetchMetaPagePost(candidateStoryId, pageInfo.pageToken, !explicitStoryId)

        const isExistingPost =
          !hasStorySpec &&
          (!!explicitStoryId || postData.is_published === true || campaign.meta_objective === 'OUTCOME_ENGAGEMENT')
        if (isExistingPost) {
          const message = typeof postData.message === 'string'
            ? postData.message
            : (typeof creative?.body === 'string' ? creative.body : null)
          const fullPicture = typeof postData.full_picture === 'string'
            ? postData.full_picture
            : (typeof creative?.image_url === 'string'
              ? creative.image_url
              : (typeof creative?.thumbnail_url === 'string' ? creative.thumbnail_url : null))
          const permalinkUrl = typeof postData.permalink_url === 'string' ? postData.permalink_url : null
          const createdTime = typeof postData.created_time === 'string' ? postData.created_time : null

          await updateCampaignWithFallback({
            ...(resolvedAccountId ? { meta_account_id: resolvedAccountId } : {}),
            meta_creative_source: 'existing_post',
            meta_post_id: candidateStoryId,
            meta_post_message: message,
            meta_post_image_url: fullPicture,
            meta_post_permalink: permalinkUrl,
            meta_post_created_time: createdTime,
          })

          return json({
            success: true,
            is_existing_post: true,
            meta_account_id: resolvedAccountId,
            page_name: pageInfo.pageName ?? (integration.page_name as string | null) ?? null,
            page_picture: pageInfo.pagePicture,
            post: {
              id: candidateStoryId,
              message,
              full_picture: fullPicture,
              permalink_url: permalinkUrl,
              created_time: createdTime,
            },
          })
        }
      }

      if (creative) {
        await updateCampaignWithFallback({
          ...(resolvedAccountId ? { meta_account_id: resolvedAccountId } : {}),
          meta_creative_source: 'new_ad',
        })
      }

      return json({
        success: true,
        is_existing_post: false,
        meta_account_id: resolvedAccountId,
        page_name: (integration.page_name as string | null) ?? null,
        page_picture: null,
        post: null,
      })
    }

    // ── SYNC STATUS ───────────────────────────────────────────────────────────
    if (action === 'sync_status') {
      const rb = await fetchCampaignReadback()
      if (rb.error) {
        if (isTokenExpired(rb.error)) {
          await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
          return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
        }
        const msg = formatMetaErr('Failed to read status from Meta', rb.error)
        return json({ success: false, error: msg }, 400)
      }

      const adsets = rb.adsets?.data ?? []
      const ads = rb.ads?.data ?? []
      const allActive =
        rb.status === 'ACTIVE' &&
        adsets.every(a => a.status === 'ACTIVE') &&
        ads.every(a => a.status === 'ACTIVE')
      const blockingAd = ads.find(a => BLOCKED_EFFECTIVE_STATUSES.has(a.effective_status ?? ''))
      const effectiveSummary =
        blockingAd?.effective_status ??
        ads.find(a => a.effective_status && a.effective_status !== 'ACTIVE')?.effective_status ??
        rb.effective_status ??
        rb.status ??
        'UNKNOWN'

      const issues = [
        ...formatIssues('Campaign', rb),
        ...adsets.flatMap(a => formatIssues('AdSet', a)),
        ...ads.flatMap(a => formatIssues('Ad', a)),
      ]

      const nextDbStatus =
        allActive && !BLOCKED_EFFECTIVE_STATUSES.has(rb.effective_status ?? '') && !blockingAd
          ? 'active'
          : 'paused'

      const resolvedAccountId = normalizeMetaAccountId(rb.account_id)
      await updateCampaignWithFallback({
        status: nextDbStatus,
        meta_effective_status: effectiveSummary,
        ...(resolvedAccountId ? { meta_account_id: resolvedAccountId } : {}),
        meta_adset_id: metaAdsetId ?? adsets[0]?.id ?? null,
        meta_ad_id: metaAdId ?? ads[0]?.id ?? null,
        meta_error: issues.length > 0 ? issues.join(' | ') : null,
      })

      return json({
        success: true,
        status: nextDbStatus,
        meta_campaign_id: metaCampaignId,
        meta_status: rb.status ?? null,
        meta_effective_status: effectiveSummary,
        adsets: adsets.map(a => ({ id: a.id, status: a.status, effective_status: a.effective_status })),
        ads: ads.map(a => ({ id: a.id, status: a.status, effective_status: a.effective_status })),
      })
    }

    // ── PAUSE / ENABLE ────────────────────────────────────────────────────────
    const isEnable = action === 'enable'
    const metaStatus = isEnable ? 'ACTIVE' : 'PAUSED'

    // Step 1: Read current Meta campaign, adsets, ads + ad account standing
    const [preState, acctStanding] = await Promise.all([
      fetchCampaignReadback(),
      isEnable && integration.account_id
        ? metaGet<{ account_status?: number; disable_reason?: number }>(`/${integration.account_id}?fields=account_status,disable_reason`, token)
        : Promise.resolve(null),
    ])

    if (preState.error) {
      if (isTokenExpired(preState.error)) {
        await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
        return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
      }
      const msg = formatMetaErr('Could not read campaign from Meta', preState.error)
      await updateCampaignWithFallback({ meta_error: msg })
      return json({ success: false, error: msg }, 400)
    }

    if (acctStanding?.error) {
      if (isTokenExpired(acctStanding.error)) {
        await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
        return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
      }
    } else if (isEnable && acctStanding && typeof acctStanding.account_status === 'number' && acctStanding.account_status !== 1) {
      const reason =
        ACCOUNT_STATUS_REASONS[acctStanding.account_status] ??
        `Meta ad account cannot run ads (account_status=${acctStanding.account_status}, disable_reason=${acctStanding.disable_reason ?? 'none'}).`
      await updateCampaignWithFallback({
        status: 'paused',
        meta_effective_status: 'WITH_ISSUES',
        meta_error: reason,
      })
      return json({ success: false, error: reason }, 400)
    }

    // Collect every adset & ad under the campaign (prefer live Meta list + fallback to stored IDs)
    const adsetIds = Array.from(new Set([
      ...(preState.adsets?.data?.map(a => a.id) ?? []),
      ...(metaAdsetId ? [metaAdsetId] : []),
    ]))
    const adIds = Array.from(new Set([
      ...(preState.ads?.data?.map(a => a.id) ?? []),
      ...(metaAdId ? [metaAdId] : []),
    ]))

    const rollbackAppliedToPaused = async (updatedCampaign: boolean, updatedAdsets: string[], updatedAds: string[]) => {
      if (!isEnable) return
      const rollbackCalls: Promise<unknown>[] = []
      for (const id of updatedAds) rollbackCalls.push(metaPost(`/${id}`, token, { status: 'PAUSED' }).catch(() => null))
      for (const id of updatedAdsets) rollbackCalls.push(metaPost(`/${id}`, token, { status: 'PAUSED' }).catch(() => null))
      if (updatedCampaign) rollbackCalls.push(metaPost(`/${metaCampaignId}`, token, { status: 'PAUSED' }).catch(() => null))
      await Promise.all(rollbackCalls)
    }

    let updatedCampaign = false
    const updatedAdsets: string[] = []
    const updatedAds: string[] = []

    // Step 2a: Update Campaign
    const cRes = await metaPost(`/${metaCampaignId}`, token, { status: metaStatus })
    if (cRes.error) {
      if (isTokenExpired(cRes.error)) {
        await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
        return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
      }
      errors.push(formatMetaErr('Campaign', cRes.error))
    } else {
      updatedCampaign = true
    }

    // Step 2b: Update AdSet(s)
    for (const asId of adsetIds) {
      let aRes = await metaPost(`/${asId}`, token, { status: metaStatus })
      if (aRes.error && (aRes.error.error_subcode === 3858081 || /dsa_beneficiary|dsa_payor/i.test(aRes.error.message ?? ''))) {
        const accountId = integration.account_id as string | undefined
        if (accountId) {
          const dsa = await resolveDsaDefaults({ admin, userId: workspaceUserId, accountId, token })
          if (dsa.beneficiary && dsa.payor) {
            aRes = await metaPost(`/${asId}`, token, {
              status: metaStatus,
              dsa_beneficiary: dsa.beneficiary,
              dsa_payor: dsa.payor,
            })
          }
        }
      }
      if (aRes.error) {
        if (isTokenExpired(aRes.error)) {
          await rollbackAppliedToPaused(updatedCampaign, updatedAdsets, updatedAds)
          await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
          return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
        }
        errors.push(formatMetaErr(`AdSet ${asId}`, aRes.error))
      } else {
        updatedAdsets.push(asId)
      }
    }

    // Step 2c: Update Ad(s)
    for (const adId of adIds) {
      const adRes = await metaPost(`/${adId}`, token, { status: metaStatus })
      if (adRes.error) {
        if (isTokenExpired(adRes.error)) {
          await rollbackAppliedToPaused(updatedCampaign, updatedAdsets, updatedAds)
          await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
          return json({ success: false, error: 'Meta token expired. Please reconnect in Settings.' }, 401)
        }
        errors.push(formatMetaErr(`Ad ${adId}`, adRes.error))
      } else {
        updatedAds.push(adId)
      }
    }

    if (errors.length > 0) {
      await rollbackAppliedToPaused(updatedCampaign, updatedAdsets, updatedAds)
      const combinedError = errors.join(' | ')
      await updateCampaignWithFallback({
        ...(isEnable ? { status: 'paused' } : {}),
        meta_error: combinedError,
      })
      return json({
        success: false,
        error: combinedError,
        errors,
        message: isEnable
          ? 'Meta rejected activation — campaign remains Paused.'
          : 'Meta rejected pause — campaign status unchanged.',
      }, 400)
    }

    // Step 3: Read back status & effective_status directly from Meta to verify acceptance
    const rb = await fetchCampaignReadback()
    if (rb.error) {
      if (isTokenExpired(rb.error)) {
        await admin.from('ad_integrations').update({ is_active: false }).eq('id', integration.id)
        return json({ success: false, error: 'Meta token expired while verifying status. Please reconnect in Settings.' }, 401)
      }
      await rollbackAppliedToPaused(updatedCampaign, updatedAdsets, updatedAds)
      const msg = formatMetaErr('Meta read-back verification failed', rb.error)
      await updateCampaignWithFallback({ ...(isEnable ? { status: 'paused' } : {}), meta_error: msg })
      return json({ success: false, error: msg }, 400)
    }

    const rbAdsets = rb.adsets?.data ?? []
    const rbAds = rb.ads?.data ?? []

    if (isEnable) {
      const issues = [
        ...formatIssues('Campaign', rb),
        ...rbAdsets.flatMap(a => formatIssues('AdSet', a)),
        ...rbAds.flatMap(a => formatIssues('Ad', a)),
      ]

      const blockedReasons: string[] = [...issues]
      if (rb.status !== 'ACTIVE') {
        blockedReasons.push(`Campaign status on Meta remained ${rb.status ?? 'UNKNOWN'}`)
      }
      if (BLOCKED_EFFECTIVE_STATUSES.has(rb.effective_status ?? '')) {
        blockedReasons.push(`Campaign effective_status on Meta is ${rb.effective_status}`)
      }
      for (const a of rbAdsets) {
        if (a.status !== 'ACTIVE' || BLOCKED_EFFECTIVE_STATUSES.has(a.effective_status ?? '')) {
          blockedReasons.push(`AdSet ${a.id} has status=${a.status}, effective_status=${a.effective_status}`)
        }
      }
      for (const ad of rbAds) {
        if (ad.status !== 'ACTIVE' || BLOCKED_EFFECTIVE_STATUSES.has(ad.effective_status ?? '')) {
          blockedReasons.push(`Ad ${ad.id} has status=${ad.status}, effective_status=${ad.effective_status}`)
        }
      }

      if (blockedReasons.length > 0) {
        await rollbackAppliedToPaused(true, adsetIds, adIds)
        const errMsg = `Meta did not activate delivery: ${blockedReasons.join(' | ')}`
        const effectiveReported =
          rbAds.find(a => BLOCKED_EFFECTIVE_STATUSES.has(a.effective_status ?? ''))?.effective_status ??
          rb.effective_status ??
          'PAUSED'
        await updateCampaignWithFallback({
          status: 'paused',
          meta_effective_status: effectiveReported,
          meta_error: errMsg,
        })
        return json({
          success: false,
          error: errMsg,
          meta_status: rb.status ?? 'PAUSED',
          meta_effective_status: effectiveReported,
          adsets: rbAdsets,
          ads: rbAds,
        }, 409)
      }

      const acceptedEffective =
        rbAds.find(a => a.effective_status && a.effective_status !== 'ACTIVE')?.effective_status ??
        rb.effective_status ??
        'ACTIVE'

      await updateCampaignWithFallback({
        status: 'active',
        meta_effective_status: acceptedEffective,
        meta_adset_id: metaAdsetId ?? rbAdsets[0]?.id ?? null,
        meta_ad_id: metaAdId ?? rbAds[0]?.id ?? null,
        meta_error: null,
      })

      return json({
        success: true,
        status: 'active',
        meta_campaign_id: metaCampaignId,
        meta_status: rb.status ?? 'ACTIVE',
        meta_effective_status: acceptedEffective,
        adsets: rbAdsets.map(a => ({ id: a.id, status: a.status, effective_status: a.effective_status })),
        ads: rbAds.map(a => ({ id: a.id, status: a.status, effective_status: a.effective_status })),
        message: `Campaign, ad set, and ad set to ACTIVE on Meta (effective status: ${acceptedEffective}).`,
      })
    }

    // PAUSE verification
    const notPaused: string[] = []
    if (rb.status !== 'PAUSED') notPaused.push(`Campaign remained ${rb.status ?? 'UNKNOWN'}`)
    for (const a of rbAdsets) {
      if (a.status !== 'PAUSED') notPaused.push(`AdSet ${a.id} remained ${a.status ?? 'UNKNOWN'}`)
    }
    for (const ad of rbAds) {
      if (ad.status !== 'PAUSED') notPaused.push(`Ad ${ad.id} remained ${ad.status ?? 'UNKNOWN'}`)
    }
    if (notPaused.length > 0) {
      const errMsg = `Meta did not confirm PAUSED status: ${notPaused.join(' | ')}`
      await updateCampaignWithFallback({ meta_error: errMsg })
      return json({ success: false, error: errMsg }, 400)
    }

    const pausedEffective = rb.effective_status ?? 'PAUSED'
    await updateCampaignWithFallback({
      status: 'paused',
      meta_effective_status: pausedEffective,
      meta_adset_id: metaAdsetId ?? rbAdsets[0]?.id ?? null,
      meta_ad_id: metaAdId ?? rbAds[0]?.id ?? null,
      meta_error: null,
    })

    return json({
      success: true,
      status: 'paused',
      meta_campaign_id: metaCampaignId,
      meta_status: rb.status ?? 'PAUSED',
      meta_effective_status: pausedEffective,
      adsets: rbAdsets.map(a => ({ id: a.id, status: a.status, effective_status: a.effective_status })),
      ads: rbAds.map(a => ({ id: a.id, status: a.status, effective_status: a.effective_status })),
      message: `Campaign, ad set, and ad paused on Meta (effective status: ${pausedEffective}).`,
    })
  } catch (err) {
    console.error(err)
    return json({ success: false, error: 'Internal server error' }, 500)
  }
})
