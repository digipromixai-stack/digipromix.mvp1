/**
 * meta-oauth Edge Function
 *
 * POST /meta-oauth  { action: 'exchange', code, redirect_uri }
 *   → exchanges OAuth code for access token, fetches ad accounts + pages
 *   → returns { accounts: [...], pages: [...], access_token }
 *
 * POST /meta-oauth  { action: 'save', access_token, account_id, account_name, page_id, page_name }
 *   → stores the chosen account in ad_integrations
 *
 * POST /meta-oauth  { action: 'disconnect' }
 *   → removes the Meta row from ad_integrations
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
import { META_GRAPH as GRAPH } from '../_shared/config.ts'
import { deleteLocalMetaData, revokeMetaPermissionsBestEffort } from '../_shared/metaDeletion.ts'
import { normalizeDsaValue, resolveDsaDefaults, saveDsaPerAccount } from '../_shared/metaDsa.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

async function graphGet(path: string, token: string) {
  const res = await fetch(`${GRAPH}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return res.json()
}

interface MetaRecord { id: string; [key: string]: unknown }

function dedupeById<T extends MetaRecord>(items: T[]): T[] {
  const seen = new Map<string, T>()
  for (const item of items) {
    if (item?.id && !seen.has(item.id)) seen.set(item.id, item)
  }
  return Array.from(seen.values())
}

async function fetchBusinessAssets(businessId: string, token: string) {
  const [ownedPages, clientPages, ownedAccounts, clientAccounts] = await Promise.all([
    graphGet(`/${businessId}/owned_pages?fields=id,name,picture`, token).catch(() => ({ data: [] })),
    graphGet(`/${businessId}/client_pages?fields=id,name,picture`, token).catch(() => ({ data: [] })),
    graphGet(`/${businessId}/owned_ad_accounts?fields=id,name,account_id,account_status,currency`, token).catch(() => ({ data: [] })),
    graphGet(`/${businessId}/client_ad_accounts?fields=id,name,account_id,account_status,currency`, token).catch(() => ({ data: [] })),
  ])
  return {
    pages: dedupeById([
      ...((ownedPages.data as MetaRecord[] | undefined) ?? []),
      ...((clientPages.data as MetaRecord[] | undefined) ?? []),
    ]),
    accounts: dedupeById([
      ...((ownedAccounts.data as MetaRecord[] | undefined) ?? []),
      ...((clientAccounts.data as MetaRecord[] | undefined) ?? []),
    ]),
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const authHeader = req.headers.get('Authorization') ?? ''

    // Authenticate via user-scoped client (passes JWT to Auth API)
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: { user }, error: authErr } = await userClient.auth.getUser()
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

    // Service-role client for privileged DB operations
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    )

    const body = await req.json()
    const { action } = body

    // ── Resolve Meta App credentials (env first, then Vault fallback) ──
    async function getSecret(envName: string, vaultName: string): Promise<string | null> {
      const fromEnv = Deno.env.get(envName)
      if (fromEnv) return fromEnv
      const { data } = await admin.rpc('get_vault_secret', { secret_name: vaultName })
      return (data as string | null) ?? null
    }

    // ── EXCHANGE code for token ────────────────────────────────────
    if (action === 'exchange') {
      const { code, redirect_uri } = body
      if (!code || !redirect_uri) return json({ error: 'code and redirect_uri required' }, 400)

      const appId     = await getSecret('META_APP_ID',     'meta_app_id')
      const appSecret = await getSecret('META_APP_SECRET', 'meta_app_secret')
      if (!appId || !appSecret) {
        return json({
          error: 'Meta credentials missing. Set META_APP_ID and META_APP_SECRET as Edge Function secrets, or store them in Supabase Vault as meta_app_id / meta_app_secret.',
        }, 500)
      }

      // Exchange code → short-lived token
      const tokenRes = await fetch(
        `${GRAPH}/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&redirect_uri=${encodeURIComponent(redirect_uri)}&code=${code}`
      )
      const tokenData = await tokenRes.json()
      if (tokenData.error) return json({ error: tokenData.error.message }, 400)

      const shortToken: string = tokenData.access_token

      // Exchange → long-lived token (~60 days)
      const llRes = await fetch(
        `${GRAPH}/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${shortToken}`
      )
      const llData = await llRes.json()
      const longToken: string = llData.access_token ?? shortToken
      const expiresIn: number = llData.expires_in ?? 5184000 // 60 days fallback

      const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString()

      // Fetch Meta app-scoped user ID, business portfolios, direct ad accounts & pages in parallel
      const [meData, businessesData, adAccountsData, pagesData] = await Promise.all([
        graphGet('/me?fields=id', longToken),
        graphGet('/me/businesses?fields=id,name', longToken).catch(() => ({ data: [] })),
        graphGet('/me/adaccounts?fields=id,name,account_id,account_status,currency', longToken),
        graphGet('/me/accounts?fields=id,name,picture', longToken),
      ])

      const rawBusinesses = (businessesData.data as Array<{ id: string; name: string }> | undefined) ?? []
      const businesses = await Promise.all(
        rawBusinesses.map(async (b) => {
          const assets = await fetchBusinessAssets(b.id, longToken)
          return { id: b.id, name: b.name, ...assets }
        }),
      )

      return json({
        access_token: longToken,
        expires_at: expiresAt,
        meta_user_id: (meData?.id as string | undefined) ?? null,
        businesses,
        accounts: adAccountsData.data ?? [],
        pages: pagesData.data ?? [],
      })
    }

    // ── FETCH assets for a chosen business portfolio ───────────────
    if (action === 'business_assets') {
      const { access_token, business_id } = body
      if (!access_token || !business_id) return json({ error: 'access_token and business_id required' }, 400)
      const assets = await fetchBusinessAssets(String(business_id), String(access_token))
      return json(assets)
    }

    // ── FETCH published Page posts ("Use an existing post") ────────
    if (action === 'page_posts') {
      const { data: integration } = await admin
        .from('ad_integrations')
        .select('access_token, page_id')
        .eq('user_id', user.id)
        .eq('platform', 'meta')
        .eq('is_active', true)
        .maybeSingle()

      if (!integration?.access_token) {
        return json({ error: 'Connect your Meta account in Settings first.' }, 400)
      }

      const targetPageId = (body.page_id as string | undefined) || (integration.page_id as string | undefined)
      if (!targetPageId) {
        return json({ error: 'No Facebook Page is linked to your Meta connection.' }, 400)
      }

      const userToken = integration.access_token as string
      // Exchange for a Page Access Token + fetch Page name and profile picture
      let pageToken = userToken
      let pageName: string | null = null
      let pagePicture: string | null = null
      try {
        const pageInfo = await graphGet(`/${targetPageId}?fields=access_token,name,picture{url}`, userToken)
        if (typeof pageInfo?.access_token === 'string' && pageInfo.access_token) {
          pageToken = pageInfo.access_token
        }
        if (typeof pageInfo?.name === 'string') pageName = pageInfo.name
        const picUrl = (pageInfo?.picture as { data?: { url?: string } } | undefined)?.data?.url
        if (typeof picUrl === 'string') pagePicture = picUrl
      } catch { /* fall back to user token */ }

      const postsData = await graphGet(
        `/${targetPageId}/published_posts?fields=id,message,created_time,full_picture,permalink_url,status_type,attachments{type,url,unshimmed_url}&limit=20`,
        pageToken,
      )
      if (postsData?.error) {
        return json({ error: postsData.error.message ?? 'Failed to fetch Page posts' }, 400)
      }

      const rawPosts = dedupeById((postsData?.data as MetaRecord[] | undefined) ?? [])
      return json({
        page_id: targetPageId,
        page_name: pageName,
        page_picture: pagePicture,
        posts: rawPosts,
      })
    }

    // ── FETCH DSA beneficiary & payor defaults for active ad account ──
    if (action === 'dsa_defaults') {
      const { data: integration } = await admin
        .from('ad_integrations')
        .select('access_token, account_id')
        .eq('user_id', user.id)
        .eq('platform', 'meta')
        .eq('is_active', true)
        .maybeSingle()

      if (!integration?.access_token || !integration?.account_id) {
        return json({ error: 'Connect your Meta account in Settings first.' }, 400)
      }

      const dsa = await resolveDsaDefaults({
        admin,
        userId: user.id,
        accountId: integration.account_id as string,
        token: integration.access_token as string,
      })

      return json({
        account_id: integration.account_id,
        beneficiary: dsa.beneficiary,
        payor: dsa.payor,
        source: dsa.source,
      })
    }

    // ── SAVE DSA beneficiary & payor per ad account ───────────────
    if (action === 'save_dsa') {
      const { data: integration } = await admin
        .from('ad_integrations')
        .select('account_id')
        .eq('user_id', user.id)
        .eq('platform', 'meta')
        .eq('is_active', true)
        .maybeSingle()

      const accountId = (typeof body.account_id === 'string' && body.account_id.trim())
        ? body.account_id.trim()
        : (integration?.account_id as string | undefined)

      if (!accountId) {
        return json({ error: 'Connect your Meta account in Settings first.' }, 400)
      }

      const beneficiary = normalizeDsaValue(body.dsa_beneficiary)
      const payor = normalizeDsaValue(body.dsa_payor)
      if (!beneficiary || !payor) {
        return json({ error: 'Both Advertiser (beneficiary) and Paid by (payer) are required.' }, 400)
      }

      await saveDsaPerAccount({
        admin,
        userId: user.id,
        accountId,
        beneficiary,
        payor,
      })

      return json({
        success: true,
        account_id: accountId,
        beneficiary,
        payor,
      })
    }

    // ── SAVE chosen account ────────────────────────────────────────
    if (action === 'save') {
      const {
        access_token,
        account_id,
        account_name,
        page_id,
        page_name,
        business_id,
        business_name,
        expires_at,
        currency,
        meta_user_id,
      } = body
      if (!access_token || !account_id) return json({ error: 'access_token and account_id required' }, 400)

      let resolvedMetaUserId: string | null = meta_user_id ?? null
      if (!resolvedMetaUserId) {
        try {
          const meData = await graphGet('/me?fields=id', access_token)
          if (meData?.id) resolvedMetaUserId = String(meData.id)
        } catch { /* non-fatal */ }
      }

      // If currency wasn't supplied by the client, fetch it from Meta once.
      // This avoids per-launch round-trips for the budget UI.
      let acctCurrency: string | null = currency ?? null
      if (!acctCurrency) {
        try {
          const acctRes = await fetch(`${GRAPH}/${account_id}?fields=currency`, {
            headers: { Authorization: `Bearer ${access_token}` },
          })
          const acctData = await acctRes.json()
          if (acctData?.currency) acctCurrency = acctData.currency as string
        } catch (e) {
          console.warn('Failed to fetch account currency:', e)
        }
      }

      const upsertPayload: Record<string, unknown> = {
        user_id: user.id,
        platform: 'meta',
        access_token,
        account_id,
        account_name: account_name ?? null,
        page_id: page_id ?? null,
        page_name: page_name ?? null,
        business_id: business_id ?? null,
        business_name: business_name ?? null,
        token_expires_at: expires_at ?? null,
        currency: acctCurrency,
        meta_user_id: resolvedMetaUserId,
        is_active: true,
      }

      // Retry gracefully if newer optional columns aren't migrated yet
      let error: { message?: string } | null = null
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await admin.from('ad_integrations').upsert(
          upsertPayload,
          { onConflict: 'user_id,platform' },
        )
        error = res.error
        if (!error) break
        let stripped = false
        for (const col of ['meta_user_id', 'business_id', 'business_name']) {
          if (error.message?.includes(col) && col in upsertPayload) {
            delete upsertPayload[col]
            stripped = true
          }
        }
        if (!stripped) break
      }

      if (error) return json({ error: error.message ?? 'Failed to save integration' }, 500)

      // Best-effort: if the user previously disconnected and now reconnects this
      // ad account, re-link any DigiPromix campaigns found via utm_campaign=<id>.
      try {
        const { data: unlinked } = await admin
          .from('campaigns')
          .select('id, channels')
          .eq('user_id', user.id)
          .is('meta_campaign_id', null)

        if (unlinked && unlinked.length > 0) {
          const unlinkedMap = new Map(unlinked.map(c => [String(c.id), c]))
          const adsRes = await graphGet(
            `/${account_id}/ads?fields=id,campaign_id,adset_id,effective_status,campaign{id,status,effective_status,created_time},creative{url_tags}&limit=100`,
            access_token,
          )
          const ads = (adsRes?.data as Array<{
            id?: string
            campaign_id?: string
            adset_id?: string
            effective_status?: string
            campaign?: { id?: string; status?: string; effective_status?: string; created_time?: string }
            creative?: { url_tags?: string }
          }> | undefined) ?? []

          // Sort newest Meta campaign first so latest launch wins if duplicates exist
          ads.sort((a, b) =>
            String(b.campaign?.created_time ?? '').localeCompare(String(a.campaign?.created_time ?? '')),
          )

          const matched = new Set<string>()
          for (const ad of ads) {
            const tags = ad.creative?.url_tags ?? ''
            const utm = new URLSearchParams(tags).get('utm_campaign')
            if (!utm || matched.has(utm)) continue
            const local = unlinkedMap.get(utm)
            const metaCampId = ad.campaign?.id ?? ad.campaign_id
            if (!local || !metaCampId) continue
            matched.add(utm)

            const prevChannels = Array.isArray(local.channels) ? (local.channels as string[]) : []
            const channels = prevChannels.includes('meta') ? prevChannels : [...prevChannels, 'meta']
            const isActive = ad.campaign?.status === 'ACTIVE' && ad.effective_status === 'ACTIVE'
            await admin
              .from('campaigns')
              .update({
                meta_campaign_id: metaCampId,
                meta_adset_id: ad.adset_id ?? null,
                meta_ad_id: ad.id ?? null,
                status: isActive ? 'active' : 'paused',
                meta_effective_status: ad.effective_status ?? ad.campaign?.effective_status ?? null,
                channels,
              })
              .eq('id', utm)
          }
        }
      } catch (relinkErr) {
        console.warn('Non-fatal Meta campaign relink error:', relinkErr)
      }

      return json({ success: true, currency: acctCurrency })
    }

    // ── DISCONNECT ─────────────────────────────────────────────────
    if (action === 'disconnect') {
      const { data: existing } = await admin
        .from('ad_integrations')
        .select('access_token')
        .eq('user_id', user.id)
        .eq('platform', 'meta')
        .maybeSingle()

      // Best-effort revocation on Meta; failure must never block local deletion
      await revokeMetaPermissionsBestEffort(existing?.access_token as string | undefined)

      // Purge token and all associated Meta Platform Data locally (idempotent)
      await deleteLocalMetaData(admin, user.id)

      return json({ success: true })
    }

    return json({ error: 'Unknown action' }, 400)
  } catch (err) {
    console.error(err)
    return json({ error: 'Internal server error' }, 500)
  }
})
