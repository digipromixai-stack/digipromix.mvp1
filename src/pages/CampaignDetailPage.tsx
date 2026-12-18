import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, RefreshCw, Play, Pause, Trash2, Rocket, Globe,
  Search, Link2, Copy, ExternalLink, Target, Users, AlertTriangle, CheckCircle2,
} from 'lucide-react'
import { useCampaigns, useUpdateCampaignStatus, useSyncMetaCampaignStatus, useDeleteCampaign, useUpdateCampaignBudget, useMetaAdCreative } from '../hooks/useCampaigns'
import { useCampaignMetrics, useRefreshCampaignMetrics } from '../hooks/useCampaignMetrics'
import { useMetaIntegration, useCampaignCurrencySymbol } from '../hooks/useAdIntegrations'
import { CampaignModal } from '../components/campaigns/CampaignModal'
import { FacebookAdPreview } from '../components/campaigns/FacebookAdPreview'
import { Modal } from '../components/ui/Modal'
import { Button } from '../components/ui/Button'
import { Spinner } from '../components/ui/Spinner'
import { SourceTag } from '../components/ui/MetricMeta'
import { useToast } from '../components/ui/Toast'
import { buildMetaAdsManagerUrl, formatDecimal, formatInteger, formatShortDate, isExistingMetaPostCampaign, timeAgo } from '../lib/utils'
import type { CampaignStatus } from '../types/database.types'

const STATUS_BADGES: Record<CampaignStatus, { label: string; cls: string }> = {
  draft:     { label: 'Draft',     cls: 'bg-surface-container text-on-surface-variant' },
  active:    { label: 'Active',    cls: 'bg-emerald-50 text-success' },
  paused:    { label: 'Paused',    cls: 'bg-orange-tint text-warning' },
  failed:    { label: 'Failed',    cls: 'bg-red-tint text-danger' },
  completed: { label: 'Completed', cls: 'bg-indigo-tint text-primary' },
}

const OBJECTIVE_LABELS: Record<string, string> = {
  OUTCOME_TRAFFIC:    'Traffic (Link Clicks)',
  OUTCOME_AWARENESS:  'Awareness (Reach)',
  OUTCOME_ENGAGEMENT: 'Engagement (Post Interaction)',
}

export function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { toast } = useToast()

  const { data: campaigns = [], isLoading } = useCampaigns()
  const campaign = campaigns.find(c => c.id === id) ?? null

  const { metaIntegration, isConnected: isMetaConnected } = useMetaIntegration()
  const sym = useCampaignCurrencySymbol(campaign ?? {})
  const { data: metrics, isLoading: metricsLoading } = useCampaignMetrics(campaign?.id)
  const { data: creativeData, isLoading: creativeLoading } = useMetaAdCreative(campaign, isMetaConnected)
  const { mutate: refreshMetrics, isPending: refreshing } = useRefreshCampaignMetrics()
  const { mutate: syncMetaStatus, isPending: syncingMetaStatus } = useSyncMetaCampaignStatus()
  const { mutate: updateStatus, isPending: updatingStatus } = useUpdateCampaignStatus()
  const { mutate: deleteCampaign, isPending: deleting } = useDeleteCampaign()
  const { mutate: updateBudget, isPending: savingBudget } = useUpdateCampaignBudget()

  const [goLiveOpen, setGoLiveOpen] = useState(false)
  const [continueOpen, setContinueOpen] = useState(false)
  const [editingBudget, setEditingBudget] = useState(false)
  const [budgetVal, setBudgetVal] = useState('')
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null)
  const [activationError, setActivationError] = useState<string | null>(null)
  const [brokenImageUrl, setBrokenImageUrl] = useState<string | null>(null)

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    )
  }

  if (!campaign) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <Link to="/campaigns" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft size={14} /> Back to Campaigns
        </Link>
        <div className="bg-surface-card border border-border-subtle rounded-2xl p-8 text-center">
          <p className="text-base font-semibold text-on-surface">Campaign not found</p>
          <p className="text-sm text-on-surface-variant mt-1">It may have been deleted or belongs to another workspace.</p>
        </div>
      </div>
    )
  }

  const badge = STATUS_BADGES[campaign.status] ?? STATUS_BADGES.draft
  const isMeta = !!campaign.meta_campaign_id
  const isGoogle = !!campaign.google_campaign_id
  const platformLabel = [isMeta && 'Meta Ads', isGoogle && 'Google Ads'].filter(Boolean).join(' + ') || 'Meta Ads'
  const adsManagerUrl = buildMetaAdsManagerUrl(
    campaign.meta_account_id ?? creativeData?.meta_account_id ?? metaIntegration?.account_id,
    campaign.meta_campaign_id,
  )
  const anyRefreshing = refreshing || syncingMetaStatus

  const isExistingPost =
    isExistingMetaPostCampaign(campaign) ||
    !!creativeData?.is_existing_post
  const checkingCreative =
    isMeta && isMetaConnected && !campaign.meta_creative_source && !campaign.meta_post_id && creativeLoading
  const postId = creativeData?.post?.id ?? campaign.meta_post_id ?? null
  const postMessage = creativeData?.post?.message ?? campaign.meta_post_message ?? null
  const postImageUrl = creativeData?.post?.full_picture ?? campaign.meta_post_image_url ?? null
  const postPermalink = creativeData?.post?.permalink_url ?? campaign.meta_post_permalink ?? null
  const postCreatedTime = creativeData?.post?.created_time ?? campaign.meta_post_created_time ?? null
  const postPageName = creativeData?.page_name ?? metaIntegration?.page_name ?? 'Facebook Page'
  const postPagePicture = creativeData?.page_picture ?? null

  const locationSummary = campaign.target_city
    ? `${campaign.target_city} (+${campaign.target_radius_km ?? 25} km, ${campaign.target_country ?? 'DE'})`
    : (campaign.target_country ?? 'Not set')
  const ageSummary = `${campaign.target_age_min ?? 18}–${campaign.target_age_max ?? 65}`
  const objectiveSummary = OBJECTIVE_LABELS[campaign.meta_objective ?? 'OUTCOME_TRAFFIC'] ?? campaign.meta_objective ?? 'Traffic (Link Clicks)'

  const handleRefresh = () => {
    setActivationError(null)
    if (isMeta) {
      syncMetaStatus(campaign.id, {
        onError: (e) => toast(`Meta status sync failed: ${(e as Error).message}`, 'error'),
      })
      if (campaign.meta_creative_source !== 'new_ad') {
        qc.invalidateQueries({ queryKey: ['meta_ad_creative', campaign.id, campaign.meta_campaign_id] })
      }
    }
    refreshMetrics(campaign.id, {
      onSuccess: (r) => {
        setLastCheckedAt(new Date().toISOString())
        toast(
          r.metrics_ingested ? `Insights & status refreshed from ${platformLabel}` : `${platformLabel} checked — no delivery data yet`,
          r.metrics_ingested ? 'success' : 'info',
        )
      },
      onError: (e) => toast(`Refresh failed: ${(e as Error).message}`, 'error'),
    })
  }

  const handleActivate = () => {
    setActivationError(null)
    updateStatus(
      {
        id: campaign.id,
        status: 'active',
        metaCampaignId: campaign.meta_campaign_id,
        googleCampaignId: campaign.google_campaign_id,
      },
      {
        onSuccess: (res) => {
          const eff = res?.meta_effective_status
          toast(
            eff ? `Campaign activated on Meta (effective status: ${eff})` : 'Campaign activated and running',
            'success',
          )
          setGoLiveOpen(false)
        },
        onError: (e) => {
          const msg = (e as Error).message
          setActivationError(msg)
          setGoLiveOpen(false)
          toast(`Activation failed: ${msg}`, 'error')
        },
      },
    )
  }

  const handlePause = () => {
    setActivationError(null)
    updateStatus(
      {
        id: campaign.id,
        status: 'paused',
        metaCampaignId: campaign.meta_campaign_id,
        googleCampaignId: campaign.google_campaign_id,
      },
      {
        onSuccess: (res) => {
          const eff = res?.meta_effective_status
          toast(eff ? `Campaign paused on Meta (${eff})` : 'Campaign paused', 'success')
        },
        onError: (e) => {
          const msg = (e as Error).message
          setActivationError(msg)
          toast(`Pause failed: ${msg}`, 'error')
        },
      },
    )
  }

  const handleDelete = () => {
    const platforms = [isGoogle && 'Google Ads', isMeta && 'Meta'].filter(Boolean).join(' & ')
    const msg = platforms
      ? `Delete this campaign from DigiPromix AND ${platforms}?`
      : 'Delete this campaign?'
    if (!confirm(msg)) return
    deleteCampaign(
      { id: campaign.id, metaCampaignId: campaign.meta_campaign_id, googleCampaignId: campaign.google_campaign_id },
      {
        onSuccess: () => {
          toast('Campaign deleted', 'success')
          navigate('/campaigns')
        },
        onError: (e) => toast(`Delete failed: ${(e as Error).message}`, 'error'),
      },
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link to="/campaigns" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft size={14} /> Back to Campaigns
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          {campaign.status === 'draft' && (
            <Button size="sm" onClick={() => setContinueOpen(true)}>
              Continue &amp; Post
            </Button>
          )}
          {campaign.status === 'paused' && (isMeta || isGoogle) && (
            <Button size="sm" onClick={() => setGoLiveOpen(true)} disabled={updatingStatus}>
              <Play size={13} className="mr-1.5" /> Activate
            </Button>
          )}
          {campaign.status === 'paused' && !isMeta && !isGoogle && (
            <Button size="sm" onClick={() => setContinueOpen(true)}>
              Continue &amp; Post to Meta
            </Button>
          )}
          {campaign.status === 'active' && (
            <Button size="sm" variant="secondary" onClick={handlePause} disabled={updatingStatus}>
              <Pause size={13} className="mr-1.5" /> Pause
            </Button>
          )}
          <Button size="sm" variant="danger" onClick={handleDelete} disabled={deleting}>
            <Trash2 size={13} className="mr-1.5" /> {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </div>

      {/* Header card */}
      <div className="bg-surface-card border border-border-subtle rounded-2xl p-6 shadow-soft space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-tint flex items-center justify-center shrink-0">
              <Rocket size={20} className="text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-on-surface">{campaign.campaign_name}</h1>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${badge.cls}`}>
                  {badge.label}
                </span>
                {campaign.meta_campaign_id && campaign.meta_effective_status && (
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant border border-border-subtle">
                    Meta effective status: {campaign.meta_effective_status}
                  </span>
                )}
              </div>
              <p className="text-xs text-on-surface-variant mt-1">
                {campaign.competitor_name
                  ? <>Counter to <span className="font-semibold text-on-surface">{campaign.competitor_name}</span></>
                  : 'Direct campaign from business profile'}
                {campaign.competitor_event && <> · {campaign.competitor_event}</>}
                {' · '}Created {timeAgo(campaign.created_at)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {campaign.channels.includes('meta') && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-indigo-tint text-primary">
                <Globe size={12} /> Meta Ads
              </span>
            )}
            {campaign.channels.includes('google') && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">
                <Search size={12} /> Google Ads
              </span>
            )}
          </div>
        </div>

        {(activationError || campaign.meta_error) && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-tint border border-danger/20 text-xs text-danger">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>{activationError || campaign.meta_error}</span>
          </div>
        )}
      </div>

      {/* Results panel (Meta Insights ads_read) */}
      <div className="bg-surface-card border border-border-subtle rounded-2xl p-6 shadow-soft space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-on-surface">Campaign Results</h2>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <SourceTag source="live" label={`${platformLabel} · Insights API`} />
              <span className="text-xs text-on-surface-variant">
                Last updated:{' '}
                <span className="font-medium text-on-surface">
                  {metrics?.last_updated
                    ? timeAgo(metrics.last_updated)
                    : lastCheckedAt
                      ? `Checked ${timeAgo(lastCheckedAt)} (0 delivery rows yet)`
                      : 'Not fetched yet'}
                </span>
              </span>
            </div>
          </div>

          {(isMeta || isGoogle) && (
            <Button size="sm" variant="secondary" onClick={handleRefresh} disabled={anyRefreshing}>
              <RefreshCw size={13} className={`mr-1.5 ${anyRefreshing ? 'animate-spin' : ''}`} />
              {anyRefreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
          )}
        </div>

        {metricsLoading ? (
          <div className="py-8 flex justify-center"><Spinner /></div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: 'Impressions', value: metrics?.has_data ? formatInteger(metrics.total_impressions) : '0', color: 'text-on-surface' },
              { label: 'Reach',       value: metrics?.has_data ? formatInteger(metrics.total_reach) : '0',       color: 'text-on-surface' },
              { label: 'Link clicks', value: metrics?.has_data ? formatInteger(metrics.total_clicks) : '0',      color: 'text-primary' },
              { label: 'Spend',       value: `${sym}${formatDecimal(metrics?.has_data ? metrics.total_spend : 0)}`, color: 'text-on-surface' },
              { label: 'CTR',         value: `${formatDecimal(metrics?.has_data && metrics.avg_ctr != null ? metrics.avg_ctr : 0, 2)}%`, color: 'text-success' },
              { label: 'CPC',         value: `${sym}${formatDecimal(metrics?.has_data && metrics.avg_cpc != null ? metrics.avg_cpc : 0)}`, color: 'text-on-surface' },
              { label: 'Conversions', value: metrics?.has_data ? formatInteger(metrics.total_conversions) : '0', color: 'text-primary' },
            ].map(item => (
              <div key={item.label} className="bg-surface-container-low border border-border-subtle rounded-xl p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">{item.label}</p>
                <p className={`text-base font-bold mt-1 ${item.color}`}>{item.value}</p>
              </div>
            ))}
          </div>
        )}

        {!isMeta && !isGoogle && (
          <p className="text-xs text-on-surface-variant">
            Delivery metrics appear once this campaign is posted to Meta Ads or Google Ads.
          </p>
        )}
      </div>

      {/* Meta setup, budget, and targeting */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface-card border border-border-subtle rounded-2xl p-6 shadow-soft space-y-4">
          <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
            <Target size={16} className="text-primary" /> Setup &amp; Targeting
          </h2>

          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <dt className="text-on-surface-variant">Business portfolio</dt>
              <dd className="font-medium text-on-surface text-right">{metaIntegration?.business_name ?? 'Personal / not linked'}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <dt className="text-on-surface-variant">Facebook Page</dt>
              <dd className="font-medium text-on-surface text-right">{metaIntegration?.page_name ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <dt className="text-on-surface-variant">Ad account</dt>
              <dd className="font-medium text-on-surface text-right">{metaIntegration?.account_name ?? metaIntegration?.account_id ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <dt className="text-on-surface-variant">Daily budget</dt>
              <dd className="font-medium text-on-surface text-right">
                {editingBudget ? (
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      value={budgetVal}
                      onChange={e => setBudgetVal(e.target.value)}
                      className="w-20 border border-outline-variant rounded px-2 py-0.5 text-xs text-right"
                    />
                    <button
                      type="button"
                      disabled={savingBudget}
                      onClick={() => {
                        const n = Number(budgetVal)
                        if (!Number.isFinite(n) || n < 1) return
                        updateBudget(
                          { id: campaign.id, daily_budget: n, metaCampaignId: campaign.meta_campaign_id, googleCampaignId: campaign.google_campaign_id },
                          {
                            onSuccess: () => { toast('Daily budget updated', 'success'); setEditingBudget(false) },
                            onError: (e) => toast(`Budget update failed: ${(e as Error).message}`, 'error'),
                          },
                        )
                      }}
                      className="text-xs text-success font-semibold hover:underline"
                    >
                      Save
                    </button>
                    <button type="button" onClick={() => setEditingBudget(false)} className="text-xs text-on-surface-variant">Cancel</button>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    {campaign.daily_budget ? `${sym}${campaign.daily_budget}/day` : 'Not set'}
                    <button
                      type="button"
                      onClick={() => { setBudgetVal(String(campaign.daily_budget ?? 5)); setEditingBudget(true) }}
                      className="text-xs text-primary hover:underline"
                    >
                      Edit
                    </button>
                  </span>
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <dt className="text-on-surface-variant">Objective</dt>
              <dd className="font-medium text-on-surface text-right">{objectiveSummary}</dd>
            </div>
            {isExistingPost && (
              <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
                <dt className="text-on-surface-variant">Ad creative</dt>
                <dd className="font-medium text-on-surface text-right">Existing Facebook Page post</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <dt className="text-on-surface-variant">Location</dt>
              <dd className="font-medium text-on-surface text-right">{locationSummary}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
              <dt className="text-on-surface-variant">Age range</dt>
              <dd className="font-medium text-on-surface text-right">{ageSummary}</dd>
            </div>
            {campaign.meta_campaign_id && (
              <>
                <div className="flex justify-between gap-4 border-b border-border-subtle pb-2">
                  <dt className="text-on-surface-variant">Meta Campaign ID</dt>
                  <dd className="flex items-center gap-2 font-mono text-xs text-on-surface text-right">
                    <span>{campaign.meta_campaign_id}</span>
                    {adsManagerUrl && (
                      <a
                        href={adsManagerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-primary hover:underline"
                      >
                        Ads Manager <ExternalLink size={11} />
                      </a>
                    )}
                  </dd>
                </div>
                {campaign.meta_effective_status && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-on-surface-variant">Meta Effective Status</dt>
                    <dd className="font-mono text-xs font-semibold text-on-surface text-right">{campaign.meta_effective_status}</dd>
                  </div>
                )}
              </>
            )}
          </dl>
        </div>

        {/* Copy & Landing page */}
        <div className="bg-surface-card border border-border-subtle rounded-2xl p-6 shadow-soft space-y-4">
          <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
            <Users size={16} className="text-primary" /> Creative &amp; Landing Page
          </h2>

          <div className="space-y-3 text-sm">
            {checkingCreative ? (
              <div className="flex items-center gap-2 text-xs text-on-surface-variant py-3">
                <Spinner /> Loading Meta ad creative…
              </div>
            ) : isExistingPost ? (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        Selected Facebook Page Post
                      </p>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-tint text-primary">
                        Existing Post
                      </span>
                    </div>
                    {postPermalink && (
                      <a
                        href={postPermalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        View on Facebook <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                  <FacebookAdPreview
                    pageName={postPageName}
                    pagePicture={postPagePicture}
                    subtitle={
                      postCreatedTime
                        ? `Sponsored · Existing Page Post · ${formatShortDate(postCreatedTime)}`
                        : 'Sponsored · Existing Facebook Page Post'
                    }
                    primaryText={postMessage || (postImageUrl ? '' : '(Selected Facebook Page post)')}
                    imageUrl={postImageUrl && brokenImageUrl !== postImageUrl ? postImageUrl : null}
                    onImageError={() => setBrokenImageUrl(postImageUrl ?? null)}
                  />
                  {postId && (
                    <p className="text-[11px] text-on-surface-variant font-mono">
                      Post ID: {postId}
                    </p>
                  )}
                </div>
                {isGoogle && (
                  <div className="pt-3 border-t border-border-subtle space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Google Search Ad Copy</p>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-0.5">Headline</p>
                      <p className="font-semibold text-on-surface">{campaign.headline}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-0.5">Description</p>
                      <p className="text-on-surface whitespace-pre-wrap">{campaign.ad_copy}</p>
                    </div>
                    {campaign.offer && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-0.5">Offer</p>
                        <p className="text-success font-medium">{campaign.offer}</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-0.5">Meta Primary Text</p>
                  <p className="text-on-surface whitespace-pre-wrap">{campaign.social_copy || campaign.ad_copy}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-0.5">Headline</p>
                  <p className="font-semibold text-on-surface">{campaign.headline}</p>
                </div>
                {campaign.offer && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-0.5">Offer</p>
                    <p className="text-success font-medium">{campaign.offer}</p>
                  </div>
                )}
              </>
            )}
            {campaign.slug && (
              <div className="pt-2 border-t border-border-subtle">
                <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-1.5">Landing Page</p>
                <div className="flex items-center gap-2">
                  <Link2 size={13} className="text-primary shrink-0" />
                  <code className="text-xs text-primary bg-indigo-tint px-2 py-1 rounded flex-1 truncate">
                    {window.location.origin}/lp/{campaign.slug}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/lp/${campaign.slug}`)
                      toast('Landing page URL copied', 'success')
                    }}
                    className="p-1.5 rounded hover:bg-surface-container text-on-surface-variant"
                    title="Copy URL"
                  >
                    <Copy size={13} />
                  </button>
                  <a
                    href={`/lp/${campaign.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded hover:bg-surface-container text-primary"
                    title="Open landing page"
                  >
                    <ExternalLink size={13} />
                  </a>
                </div>
                <p className="text-xs text-on-surface-variant mt-2">
                  {campaign.views_count} view{campaign.views_count === 1 ? '' : 's'} · {campaign.leads_count} lead{campaign.leads_count === 1 ? '' : 's'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirm Activate Modal */}
      {goLiveOpen && (
        <Modal open={true} onClose={() => setGoLiveOpen(false)} title="Confirm Campaign Activation" size="md">
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-xl border border-amber-200">
              <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={20} />
              <div className="text-sm text-amber-900">
                <p className="font-semibold mb-1">Your ads will start running and spending money immediately.</p>
                <p>
                  Turning on <strong>{campaign.campaign_name}</strong> sets the Campaign, Ad Set, and Ad status to{' '}
                  <strong>ACTIVE</strong> in Meta Ads Manager.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="secondary" onClick={() => setGoLiveOpen(false)}>Cancel</Button>
              <Button onClick={handleActivate} loading={updatingStatus}>
                <CheckCircle2 size={14} className="mr-1.5" /> Confirm &amp; Go Live
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Continue Draft Modal */}
      <CampaignModal
        open={continueOpen}
        initialCampaign={campaign}
        onClose={() => setContinueOpen(false)}
      />
    </div>
  )
}
