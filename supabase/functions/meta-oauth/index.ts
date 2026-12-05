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
    graphGet(`/${businessId}/owned_pages?fields=id,name,category`, token).catch(() => ({ data: [] })),
    graphGet(`/${businessId}/client_pages?fields=id,name,category`, token).catch(() => ({ data: [] })),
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
        graphGet('/me/accounts?fields=id,name,category', longToken),
      ])

      const rawBusinesses = ((businessesData.data as Array<{ id: string; name: string }> | undefined) ?? []).slice(0, 10)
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

    // ── SAVE chosen account ────────────────────────────────────────
    if (action === 'save') {
      const { access_token, account_id, account_name, page_id, page_name, expires_at, currency, meta_user_id } = body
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

      const upsertPayload = {
        user_id: user.id,
        platform: 'meta',
        access_token,
        account_id,
        account_name: account_name ?? null,
        page_id: page_id ?? null,
        page_name: page_name ?? null,
        token_expires_at: expires_at ?? null,
        currency: acctCurrency,
        meta_user_id: resolvedMetaUserId,
        is_active: true,
      }

      let { error } = await admin.from('ad_integrations').upsert(
        upsertPayload,
        { onConflict: 'user_id,platform' }
      )
      // Fallback if migration 022 (meta_user_id column) hasn't been applied yet
      if (error && error.message?.includes('meta_user_id')) {
        const { meta_user_id: _omitted, ...withoutMetaUserId } = upsertPayload
        void _omitted
        const retry = await admin.from('ad_integrations').upsert(
          withoutMetaUserId,
          { onConflict: 'user_id,platform' }
        )
        error = retry.error
      }

      if (error) return json({ error: error.message }, 500)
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
