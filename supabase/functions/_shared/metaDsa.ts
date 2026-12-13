/**
 * Meta Digital Services Act (DSA) helpers.
 *
 * Ad sets targeting any EU (or EEA) country must include `dsa_beneficiary` and
 * `dsa_payor` (strings, max 512 chars) on POST /act_{id}/adsets (and when
 * updating/copying ad sets) unless ad-account defaults are already saved.
 */

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { META_GRAPH as GRAPH } from './config.ts'

export const EU_DSA_COUNTRIES = new Set([
  // 27 EU member states
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  // EEA states covered by Meta DSA enforcement
  'IS', 'LI', 'NO',
])

export function isEuDsaTarget(countries: string[]): boolean {
  return countries.some((c) => EU_DSA_COUNTRIES.has(String(c).trim().toUpperCase()))
}

export function normalizeDsaValue(val: unknown): string {
  if (typeof val !== 'string') return ''
  return val.trim().slice(0, 512)
}

function firstNonEmptyString(val: unknown): string {
  if (typeof val === 'string') return normalizeDsaValue(val)
  if (Array.isArray(val)) {
    for (const item of val) {
      const s = firstNonEmptyString(item)
      if (s) return s
    }
  }
  return ''
}

function parseDsaRecommendations(body: Record<string, unknown>): { beneficiary: string; payor: string } {
  const rows = Array.isArray(body?.data) ? (body.data as Array<Record<string, unknown>>) : []
  const first = rows[0] ?? {}
  const nested = (body?.dsa_recommendations as Record<string, unknown> | undefined) ?? {}

  const beneficiary =
    firstNonEmptyString(first.beneficiary) ||
    firstNonEmptyString(first.dsa_beneficiary) ||
    firstNonEmptyString(nested.beneficiary) ||
    firstNonEmptyString(body?.beneficiary) ||
    firstNonEmptyString(body?.dsa_beneficiary)

  const payor =
    firstNonEmptyString(first.payor) ||
    firstNonEmptyString(first.dsa_payor) ||
    firstNonEmptyString(nested.payor) ||
    firstNonEmptyString(body?.payor) ||
    firstNonEmptyString(body?.dsa_payor)

  return { beneficiary, payor }
}

async function metaGetJson(path: string, token: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(`${GRAPH}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    })
    return (await res.json().catch(() => ({}))) as Record<string, unknown>
  } catch {
    return {}
  }
}

export interface DsaResolution {
  beneficiary: string
  payor: string
  source: 'saved' | 'meta_default' | 'meta_recommendation' | 'profile' | 'empty'
}

/**
 * Prefill order:
 * 1. Saved per-ad-account values in `meta_dsa_settings` (if user previously saved/changed them)
 * 2. GET /act_{id}?fields=default_dsa_beneficiary,default_dsa_payor
 * 3. GET /act_{id}/dsa_recommendations
 * 4. Business name from `profiles`
 */
export async function resolveDsaDefaults({
  admin,
  userId,
  accountId,
  token,
}: {
  admin: SupabaseClient
  userId: string
  accountId: string
  token: string
}): Promise<DsaResolution> {
  let beneficiary = ''
  let payor = ''
  let source: DsaResolution['source'] = 'empty'

  // 1. Saved per ad account
  try {
    const { data: saved } = await admin
      .from('meta_dsa_settings')
      .select('dsa_beneficiary, dsa_payor')
      .eq('user_id', userId)
      .eq('account_id', accountId)
      .maybeSingle()
    const sb = normalizeDsaValue(saved?.dsa_beneficiary)
    const sp = normalizeDsaValue(saved?.dsa_payor)
    if (sb) beneficiary = sb
    if (sp) payor = sp
    if (beneficiary && payor) return { beneficiary, payor, source: 'saved' }
  } catch {
    // Table may not exist yet before migration 028
  }

  // 2. Meta Ad Account default fields
  if (!beneficiary || !payor) {
    const acct = await metaGetJson(`/${accountId}?fields=default_dsa_beneficiary,default_dsa_payor`, token)
    const db = normalizeDsaValue(acct?.default_dsa_beneficiary)
    const dp = normalizeDsaValue(acct?.default_dsa_payor)
    if (!beneficiary && db) { beneficiary = db; if (source === 'empty') source = 'meta_default' }
    if (!payor && dp) { payor = dp; if (source === 'empty') source = 'meta_default' }
    if (beneficiary && payor) return { beneficiary, payor, source: source === 'empty' ? 'meta_default' : source }
  }

  // 3. Meta Ad Account DSA recommendations
  if (!beneficiary || !payor) {
    const recs = await metaGetJson(`/${accountId}/dsa_recommendations`, token)
    const parsed = parseDsaRecommendations(recs)
    if (!beneficiary && parsed.beneficiary) {
      beneficiary = parsed.beneficiary
      if (source === 'empty') source = 'meta_recommendation'
    }
    if (!payor && parsed.payor) {
      payor = parsed.payor
      if (source === 'empty') source = 'meta_recommendation'
    }
    if (beneficiary && payor) return { beneficiary, payor, source: source === 'empty' ? 'meta_recommendation' : source }
  }

  // 4. Business name from profile
  if (!beneficiary || !payor) {
    const { data: profile } = await admin
      .from('profiles')
      .select('business_name')
      .eq('id', userId)
      .maybeSingle()
    const biz = normalizeDsaValue(profile?.business_name)
    if (biz) {
      if (!beneficiary) { beneficiary = biz; if (source === 'empty') source = 'profile' }
      if (!payor) { payor = biz; if (source === 'empty') source = 'profile' }
    }
  }

  return { beneficiary, payor, source }
}

export async function saveDsaPerAccount({
  admin,
  userId,
  accountId,
  beneficiary,
  payor,
}: {
  admin: SupabaseClient
  userId: string
  accountId: string
  beneficiary: string
  payor: string
}): Promise<void> {
  const b = normalizeDsaValue(beneficiary)
  const p = normalizeDsaValue(payor)
  if (!b || !p || !accountId) return
  try {
    await admin.from('meta_dsa_settings').upsert(
      {
        user_id: userId,
        account_id: accountId,
        dsa_beneficiary: b,
        dsa_payor: p,
      },
      { onConflict: 'user_id,account_id' },
    )
  } catch (err) {
    console.warn('Non-fatal meta_dsa_settings upsert warning:', err)
  }
}
