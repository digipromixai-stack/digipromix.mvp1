import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { META_GRAPH } from './config.ts'
import { updateCampaignWithColumnFallback } from './metaPost.ts'

/**
 * Best-effort permission revocation on Meta (`DELETE /me/permissions`).
 * Failures (including expired or already-revoked tokens) are swallowed so
 * local deletion always completes.
 */
export async function revokeMetaPermissionsBestEffort(token: string | null | undefined): Promise<void> {
  if (!token) return
  try {
    await fetch(`${META_GRAPH}/me/permissions`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5_000),
    })
  } catch (err) {
    console.warn('Best-effort Meta DELETE /me/permissions failed (ignored):', err)
  }
}

/**
 * Deletes the user's Meta access token and associated Meta Platform Data from
 * DigiPromix's active database tables. Safe to call repeatedly (idempotent).
 */
export async function deleteLocalMetaData(admin: SupabaseClient, userId: string): Promise<void> {
  // 1. Delete Meta OAuth integration & stored access token
  const { error: intErr } = await admin
    .from('ad_integrations')
    .delete()
    .eq('user_id', userId)
    .eq('platform', 'meta')
  if (intErr) throw new Error(`ad_integrations delete failed: ${intErr.message}`)

  // 2. Delete Meta daily performance rows (including raw Meta Insights payloads)
  const { error: perfErr } = await admin
    .from('campaign_performance')
    .delete()
    .eq('user_id', userId)
    .eq('platform', 'meta')
  if (perfErr) console.warn('campaign_performance meta delete warning:', perfErr.message)

  // 3. Delete legacy campaign_metrics rows for Meta if present
  const { error: legacyErr } = await admin
    .from('campaign_metrics')
    .delete()
    .eq('user_id', userId)
    .eq('platform', 'meta')
  if (legacyErr) console.warn('campaign_metrics meta delete warning:', legacyErr.message)

  // 4. Delete Meta-sourced optimization recommendations
  const { error: recErr } = await admin
    .from('ai_recommendations')
    .delete()
    .eq('user_id', userId)
    .eq('metadata->>platform', 'meta')
  if (recErr) console.warn('ai_recommendations meta delete warning:', recErr.message)

  // 5. Delete Meta Ad Library signals for this user
  const { error: sigErr } = await admin
    .from('signals')
    .delete()
    .eq('user_id', userId)
    .eq('source', 'meta_ad_library')
  if (sigErr) console.warn('signals meta delete warning:', sigErr.message)

  // 6. Delete Meta managed ad accounts if any were provisioned
  const { error: managedErr } = await admin
    .from('managed_ads_accounts')
    .delete()
    .eq('user_id', userId)
    .eq('platform', 'meta')
  if (managedErr) console.warn('managed_ads_accounts meta delete warning:', managedErr.message)

  // 6b. Delete saved Meta DSA beneficiary/payor settings
  const { error: dsaErr } = await admin
    .from('meta_dsa_settings')
    .delete()
    .eq('user_id', userId)
  if (dsaErr) console.warn('meta_dsa_settings delete warning:', dsaErr.message)

  // 7. Clear Meta IDs, errors, and channels on campaigns; clear embedding outcomes for Meta campaigns
  const { data: metaCampaigns } = await admin
    .from('campaigns')
    .select('id, channels, meta_campaign_id, meta_adset_id, meta_ad_id, meta_error')
    .eq('user_id', userId)

  for (const c of metaCampaigns ?? []) {
    const ch = Array.isArray(c.channels) ? (c.channels as string[]) : []
    const hasMetaChannel = ch.includes('meta') || ch.includes('instagram')
    const hasMetaIds = !!(c.meta_campaign_id || c.meta_adset_id || c.meta_ad_id || c.meta_error)
    if (!hasMetaChannel && !hasMetaIds) continue

    const filteredChannels = ch.filter((x) => x !== 'meta' && x !== 'instagram')
    await updateCampaignWithColumnFallback(admin, String(c.id), {
      meta_campaign_id: null,
      meta_adset_id: null,
      meta_ad_id: null,
      meta_effective_status: null,
      meta_error: null,
      meta_account_id: null,
      meta_creative_source: null,
      meta_post_id: null,
      meta_post_message: null,
      meta_post_image_url: null,
      meta_post_permalink: null,
      meta_post_created_time: null,
      channels: filteredChannels,
    }, [
      [
        'meta_account_id', 'meta_creative_source', 'meta_post_id',
        'meta_post_message', 'meta_post_image_url', 'meta_post_permalink', 'meta_post_created_time',
      ],
      ['meta_effective_status'],
    ])

    await admin
      .from('campaign_embeddings')
      .update({
        outcome_impressions: null,
        outcome_clicks: null,
        outcome_spend: null,
        outcome_conversions: null,
        outcome_leads: null,
      })
      .eq('campaign_id', c.id)
  }
}
