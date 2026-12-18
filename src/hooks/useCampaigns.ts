import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Campaign, CampaignStatus } from '../types/database.types'

export function useCampaigns() {
  const { businessId } = useAuth()
  return useQuery<Campaign[]>({
    queryKey: ['campaigns', businessId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('user_id', businessId!)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Campaign[]
    },
    enabled: !!businessId,
  })
}

async function callEdgeFunction(fnName: string, body: Record<string, unknown>) {
  const { data: { session } } = await supabase.auth.getSession()
  const token = session?.access_token
  if (!token) throw new Error('Not authenticated')
  const res = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${fnName}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  )
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.success === false) {
    throw new Error(data.error ?? data.message ?? `${fnName} failed (${res.status})`)
  }
  return data
}

export interface CampaignStatusResult {
  meta_status?: string | null
  meta_effective_status?: string | null
  message?: string
}

export function useUpdateCampaignStatus() {
  const qc = useQueryClient()
  return useMutation<CampaignStatusResult, Error, {
    id: string
    status: CampaignStatus
    googleCampaignId?: string | null
    metaCampaignId?: string | null
  }>({
    mutationFn: async ({ id, status, googleCampaignId, metaCampaignId }) => {
      const platformAction =
        status === 'active'
          ? 'enable'
          : (status === 'paused' || status === 'completed')
            ? 'pause'
            : null

      if (platformAction) {
        let metaResult: CampaignStatusResult = {}

        if (!googleCampaignId && !metaCampaignId) {
          // Never mark an unposted campaign Active/Paused on ad platforms without a real link
          if (status === 'completed') {
            const { error } = await supabase.from('campaigns').update({ status: 'completed' }).eq('id', id)
            if (error) throw error
            return { message: 'Campaign marked as completed' }
          }
          throw new Error(
            'This campaign is not linked to Meta Ads or Google Ads yet. Post it to an ad platform first.',
          )
        }

        if (googleCampaignId) {
          await callEdgeFunction('manage-google-ads-campaign', { campaign_id: id, action: platformAction })
        }
        if (metaCampaignId) {
          try {
            metaResult = await callEdgeFunction('manage-meta-campaign', { campaign_id: id, action: platformAction })
          } catch (err) {
            // Ensure cache reloads any updated meta_error / status from DB even when Meta rejects
            qc.invalidateQueries({ queryKey: ['campaigns'] })
            throw err
          }
        }

        if (status === 'completed') {
          const { error } = await supabase.from('campaigns').update({ status: 'completed' }).eq('id', id)
          if (error) throw error
        }

        return metaResult
      }

      const { error } = await supabase.from('campaigns').update({ status }).eq('id', id)
      if (error) throw error
      return {}
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['campaigns'] }),
  })
}

export function useSyncMetaCampaignStatus() {
  const qc = useQueryClient()
  return useMutation<CampaignStatusResult, Error, string>({
    mutationFn: async (campaignId) => {
      return callEdgeFunction('manage-meta-campaign', { campaign_id: campaignId, action: 'sync_status' })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['campaigns'] }),
  })
}

export function useUpdateCampaignBudget() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, daily_budget, metaCampaignId }: {
      id: string
      daily_budget: number
      metaCampaignId?: string | null
      googleCampaignId?: string | null
    }) => {
      if (metaCampaignId) {
        await callEdgeFunction('manage-meta-campaign', {
          campaign_id: id,
          action: 'update_budget',
          daily_budget,
        })
        return
      }

      const { error } = await supabase
        .from('campaigns')
        .update({ daily_budget })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['campaigns'] }),
  })
}

export interface MetaAdCreativeResult {
  success?: boolean
  is_existing_post?: boolean
  meta_account_id?: string | null
  page_name?: string | null
  page_picture?: string | null
  post?: {
    id: string
    message?: string | null
    full_picture?: string | null
    permalink_url?: string | null
    created_time?: string | null
  } | null
}

export function useMetaAdCreative(
  campaign: Pick<Campaign, 'id' | 'meta_campaign_id' | 'meta_creative_source' | 'meta_post_id'> | null | undefined,
  metaConnected: boolean,
) {
  const qc = useQueryClient()
  return useQuery<MetaAdCreativeResult>({
    queryKey: ['meta_ad_creative', campaign?.id, campaign?.meta_campaign_id],
    queryFn: async () => {
      const data = await callEdgeFunction('manage-meta-campaign', {
        campaign_id: campaign!.id,
        action: 'sync_creative',
      }) as MetaAdCreativeResult
      if (!campaign?.meta_creative_source || data.is_existing_post) {
        qc.invalidateQueries({ queryKey: ['campaigns'] })
      }
      return data
    },
    enabled: !!campaign?.id && !!campaign?.meta_campaign_id && metaConnected && campaign.meta_creative_source !== 'new_ad',
    staleTime: 10 * 60 * 1000,
    retry: false,
  })
}

export function useDeleteCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, googleCampaignId, metaCampaignId }: {
      id: string
      googleCampaignId?: string | null
      metaCampaignId?: string | null
    }) => {
      if (googleCampaignId) {
        await callEdgeFunction('manage-google-ads-campaign', { campaign_id: id, action: 'delete' })
        return
      }
      if (metaCampaignId) {
        await callEdgeFunction('manage-meta-campaign', { campaign_id: id, action: 'delete' })
        return
      }
      const { error } = await supabase.from('campaigns').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['campaigns'] }),
  })
}
