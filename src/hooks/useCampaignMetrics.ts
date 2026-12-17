import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export interface CampaignMetricRow {
  date:            string
  platform:        'meta' | 'google'
  impressions:     number
  reach?:          number
  clicks:          number
  spend:           number
  conversions:     number
  ctr:             number | null
  cpc:             number | null
  conversion_rate: number | null
  raw_payload?:    Record<string, unknown> | null
  fetched_at?:     string | null
}

export interface CampaignMetricsSummary {
  total_spend:       number
  total_clicks:      number
  total_impressions: number
  total_reach:       number
  total_conversions: number
  avg_ctr:           number | null
  avg_cpc:           number | null
  last_updated:      string | null
  rows:              CampaignMetricRow[]
  has_data:          boolean
}

/** Pulls fresh insights from the ad platform(s) for one campaign on demand. */
export function useRefreshCampaignMetrics() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error('Not authenticated')
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/optimize-campaigns`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ campaign_id: campaignId }),
        },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Refresh failed')
      const firstErr = (data.errors as Array<{ error: string }> | undefined)?.[0]
      if (firstErr) throw new Error(firstErr.error)
      return data as { metrics_ingested?: number }
    },
    onSuccess: (_d, campaignId) => {
      qc.invalidateQueries({ queryKey: ['campaign_metrics', campaignId] })
      qc.invalidateQueries({ queryKey: ['ai_recommendations'] })
    },
  })
}

function extractRowClicks(r: CampaignMetricRow): number {
  if (r.platform === 'meta' && r.raw_payload) {
    const raw = r.raw_payload as {
      inline_link_clicks?: number | string
      actions?: Array<{ action_type?: string; value?: number | string }>
    }
    if (raw.inline_link_clicks != null) {
      return Number(raw.inline_link_clicks) || 0
    }
    if (Array.isArray(raw.actions)) {
      const linkClick = raw.actions.find(a => a.action_type === 'link_click')
      return linkClick?.value != null ? (Number(linkClick.value) || 0) : 0
    }
  }
  return Number(r.clicks ?? 0)
}

export function useCampaignMetrics(campaignId: string | undefined) {
  const { businessId } = useAuth()

  return useQuery({
    queryKey: ['campaign_metrics', campaignId],
    queryFn: async (): Promise<CampaignMetricsSummary> => {
      const { data } = await supabase
        .from('campaign_performance')
        .select('date, platform, impressions, clicks, spend, conversions, ctr, cpc, conversion_rate, raw_payload, fetched_at')
        .eq('campaign_id', campaignId!)
        .eq('user_id', businessId!)
        .order('date', { ascending: false })
        .limit(90)

      const rows = (data ?? []) as CampaignMetricRow[]

      if (rows.length === 0) {
        return {
          total_spend: 0, total_clicks: 0, total_impressions: 0, total_reach: 0,
          total_conversions: 0, avg_ctr: null, avg_cpc: null, last_updated: null,
          rows: [], has_data: false,
        }
      }

      const total_spend       = rows.reduce((s, r) => s + Number(r.spend       ?? 0), 0)
      const total_clicks      = rows.reduce((s, r) => s + extractRowClicks(r), 0)
      const total_impressions = rows.reduce((s, r) => s + Number(r.impressions ?? 0), 0)
      const total_reach       = rows.reduce((s, r) => s + Number((r.raw_payload as { reach?: number | string } | null)?.reach ?? r.reach ?? 0), 0)
      const total_conversions = rows.reduce((s, r) => s + Number(r.conversions ?? 0), 0)
      const avg_ctr  = total_impressions > 0 ? (total_clicks / total_impressions) * 100 : null
      const avg_cpc  = total_clicks > 0 ? total_spend / total_clicks : null
      const last_updated = rows
        .map(r => r.fetched_at || r.date)
        .filter((v): v is string => !!v)
        .sort()
        .pop() ?? null

      return {
        total_spend, total_clicks, total_impressions, total_reach,
        total_conversions, avg_ctr, avg_cpc, last_updated, rows, has_data: true,
      }
    },
    enabled: !!businessId && !!campaignId,
    staleTime: 10 * 60 * 1000, // 10 min — optimize-campaigns runs daily
  })
}
