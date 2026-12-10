import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ExternalLink, CheckCircle2, Zap, Sparkles, ArrowRight, HelpCircle,
} from 'lucide-react'
import { EmptyState } from '../components/ui/EmptyState'
import { Spinner } from '../components/ui/Spinner'
import { CampaignModal } from '../components/campaigns/CampaignModal'
import { useDetectedChanges } from '../hooks/useDetectedChanges'
import { useCampaigns } from '../hooks/useCampaigns'
import { useMetaIntegration, useGoogleAdsIntegration, minDailyForCurrency } from '../hooks/useAdIntegrations'
import { useValuePerLead, useProfile } from '../hooks/useProfile'
import { timeAgo } from '../lib/utils'
import type { Campaign, DetectedChangeWithCompetitor, Opportunity } from '../types/database.types'
import { SourceTag, InfoTooltip } from '../components/ui/MetricMeta'
import { opportunityEconomics } from '../lib/economics'
import { useOpportunities } from '../hooks/useOpportunities'

// ── Design tokens ─────────────────────────────────────────────────────────────

const SEV: Record<string, { label: string; badge: string }> = {
  high:   { label: 'HIGH',   badge: 'bg-danger text-white' },
  medium: { label: 'MEDIUM', badge: 'bg-warning text-white' },
  low:    { label: 'LOW',    badge: 'bg-primary text-white' },
}

const TYPE: Record<string, { color: string; bg: string; label: string }> = {
  promotion:        { color: 'text-pink-600',   bg: 'bg-pink-50',   label: 'Promotion' },
  price_change:     { color: 'text-warning',    bg: 'bg-orange-tint', label: 'Price Change' },
  campaign_launch:  { color: 'text-danger',     bg: 'bg-red-tint',  label: 'Campaign Launch' },
  new_landing_page: { color: 'text-primary',    bg: 'bg-indigo-tint', label: 'New Landing Page' },
  new_blog_post:    { color: 'text-success',    bg: 'bg-success/10', label: 'New Blog Post' },
  banner_change:    { color: 'text-violet-600', bg: 'bg-violet-50', label: 'Banner Change' },
  content_change:   { color: 'text-on-surface-variant', bg: 'bg-surface-container-low', label: 'Content Change' },
}

const AVATAR_COLORS = [
  '#3525cd', '#c2683a', '#2f8f7d', '#a83278',
  '#5b6477', '#c43d3d', '#2563eb', '#1f9d5b',
]

function avatarColor(name = '') {
  return AVATAR_COLORS[(name.charCodeAt(0) ?? 65) % AVATAR_COLORS.length]
}

function getInitial(name = '') { return (name[0] ?? '?').toUpperCase() }

// Per-industry CPC + conversion baselines come from src/lib/economics.ts —
// the same table the backend (predict-budget / score-opportunities) uses, so
// the numbers shown here can't drift from the rest of the product.

// ── Helpers: generate counter content from real signal data ───────────────────

function genHeadlines(c: DetectedChangeWithCompetitor, ownIndustry?: string | null): [string, string] {
  const t = c.change_type
  const industry = ownIndustry?.trim()
  const comp = c.competitors?.name?.trim()
  if (t === 'price_change')
    return ['Transparent Pricing & Clear Value', 'Compare Plans Built for Reliability']
  if (t === 'promotion' || t === 'campaign_launch')
    return ['Stand Out with a Dedicated Offer', 'Win Active Buyers with Proven Value']
  if (t === 'new_landing_page')
    return ['Discover the Smarter Choice in Your Market', 'Solutions Tailored to Your Goals']
  if (industry) {
    return [
      `Trusted ${industry} Solutions`,
      comp ? `Respond to ${comp} with Clear Value` : `${industry} — Ready to Start`,
    ]
  }
  return [
    comp ? `Stand Out from ${comp} with Clear Value` : 'Direct Response Campaign',
    'Capture Active Demand with Proven Quality',
  ]
}

function genPrimaryText(c: DetectedChangeWithCompetitor): string {
  const desc = (c.description ?? '').trim()
  if (
    !desc ||
    /new promotional content/i.test(desc) ||
    /^Page content changed\s*\(/i.test(desc) ||
    /^Minor text update/i.test(desc)
  ) {
    return ''
  }
  return desc.length > 180 ? desc.slice(0, 177) + '…' : desc
}

function genOffer(c: DetectedChangeWithCompetitor): string {
  const t = c.change_type
  if (t === 'price_change') return 'Fair pricing guarantee & direct support'
  if (t === 'promotion') return 'Special introductory discount for new clients'
  if (t === 'campaign_launch') return 'Comprehensive service package with bonus consultation'
  return 'Premium onboarding with tailored service package'
}

type SignalFilter = 'all' | 'high' | 'price_change' | 'promotion' | 'campaign_launch'

// ── Signal row ──────────────────────────────────────────────────────────────

function CampaignSignalRow({
  change,
  activeCampaign,
  opportunity,
  ownIndustry,
  onCounter,
}: {
  change: DetectedChangeWithCompetitor
  activeCampaign: Campaign | null
  opportunity: Opportunity | null
  ownIndustry?: string | null
  onCounter: () => void
}) {
  const sev  = SEV[change.severity] ?? SEV.low
  const typ  = TYPE[change.change_type] ?? TYPE.content_change
  const comp = change.competitors?.name ?? 'Unknown'
  const domain = change.competitors?.website_url?.replace(/^https?:\/\//, '').replace(/\/$/, '') ?? ''
  const industry = ownIndustry?.trim() || change.competitors?.industry || 'General'

  const isLive   = activeCampaign?.status === 'active'
  const isPaused = activeCampaign?.status === 'paused'
  const headline = activeCampaign?.headline ?? genHeadlines(change, ownIndustry)[0]

  const valuePerLead = useValuePerLead()
  // Numbers come from the scored opportunity for this signal, so they match
  // Opportunities and Command Center exactly. Unscored signals show "—".
  const econ = opportunity ? opportunityEconomics(opportunity, valuePerLead) : null

  return (
    <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 bg-surface-card border border-border-subtle rounded-2xl p-5 shadow-soft hover:shadow-soft-md transition-shadow">

      {/* Left: identity */}
      <div className="flex sm:flex-col gap-3 sm:gap-2 sm:w-36 shrink-0">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-base shrink-0"
          style={{ background: avatarColor(comp) }}
        >
          {getInitial(comp)}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-on-surface leading-snug">{comp}</p>
          {domain && <p className="text-[11px] text-on-surface-variant truncate">{domain}</p>}
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${typ.color} ${typ.bg}`}>
              {typ.label}
            </span>
            <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${sev.badge}`}>
              {sev.label}
            </span>
          </div>
          <p className="text-[11px] text-on-surface-variant/70 mt-1">{timeAgo(change.detected_at)}</p>
        </div>
      </div>

      {/* Middle: content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-on-surface leading-snug mb-1">{change.title}</p>
        {change.description && (
          <p className="text-xs text-on-surface-variant mb-3 line-clamp-2">{change.description}</p>
        )}

        <div className={`rounded-xl p-3 mb-3 ${isLive ? 'bg-success/10' : isPaused ? 'bg-orange-tint' : 'bg-indigo-tint'}`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1 ${isLive ? 'text-success' : isPaused ? 'text-warning' : 'text-primary'}`}>
            <Sparkles size={11} />
            {isLive ? 'Active Counter Campaign' : isPaused ? 'Paused Counter Campaign' : 'AI Recommended Counter'}
          </p>
          <p className={`text-sm font-bold italic leading-snug ${isLive ? 'text-success' : isPaused ? 'text-warning' : 'text-primary'}`}>
            "{headline}"
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-0.5 flex items-center gap-1">
              Est. Leads
              <InfoTooltip title="How Estimated Leads are calculated">
                {econ
                  ? <>Range around the opportunity score's estimate ({econ.leads}) for a weekly budget of {econ.weeklyBudget?.toLocaleString('de-DE') ?? '—'} € in {industry}. Same figure as on the Opportunities page. Becomes Actual Leads once the campaign runs.</>
                  : <>This signal has not been scored as an opportunity yet, so there is no estimate.</>}
              </InfoTooltip>
            </p>
            <p className="font-mono text-sm font-bold text-on-surface">{econ?.leadsLabel ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-0.5 flex items-center gap-1">
              Est. Revenue
              <InfoTooltip title="How Estimated Revenue is calculated">
                Estimated Leads ({econ?.leads ?? '—'}) × your configured Value Per Lead ({valuePerLead} €, set in Settings).
              </InfoTooltip>
            </p>
            <p className="font-mono text-sm font-bold text-on-surface">{econ ? `${econ.value.toLocaleString('de-DE')} €` : '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-0.5 flex items-center gap-1">
              Avg. CPC
              <InfoTooltip title="Where Avg. CPC comes from">
                Estimated cost-per-click from the opportunity score (industry benchmark for {industry}, adjusted for this signal).
              </InfoTooltip>
            </p>
            <p className="font-mono text-sm font-bold text-on-surface">{econ?.cpc != null ? `${econ.cpc.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €` : '—'}</p>
          </div>
        </div>
        <SourceTag source="benchmark" className="mt-2" />
      </div>

      {/* Right: action */}
      <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:w-52 shrink-0 gap-2">
        {(isLive || isPaused) && activeCampaign ? (
          <>
            <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg ${isLive ? 'text-success bg-success/10' : 'text-warning bg-orange-tint'}`}>
              <CheckCircle2 size={13} /> {isLive ? 'Live' : 'Paused'}
            </span>
            <p className="text-xs text-on-surface-variant text-right">{activeCampaign.campaign_name}</p>
            <Link to={`/campaigns/${activeCampaign.id}`} className="text-xs font-semibold text-primary inline-flex items-center gap-1 hover:underline">
              View Campaign <ArrowRight size={11} />
            </Link>
          </>
        ) : (
          <>
            <button
              onClick={onCounter}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-primary hover:opacity-90 text-white text-sm font-bold py-2.5 px-4 rounded-xl transition-all shrink-0"
            >
              <Zap size={14} /> Launch Counter Campaign
            </button>
            {change.monitored_pages?.url && (
              <a
                href={change.monitored_pages.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-primary inline-flex items-center gap-1 hover:underline"
              >
                View Change <ExternalLink size={11} />
              </a>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function InterceptionPage() {
  const [signalFilter, setSignalFilter] = useState<SignalFilter>('all')
  const [interceptTarget, setInterceptTarget] = useState<DetectedChangeWithCompetitor | null>(null)

  const { data: changes = [], isLoading } = useDetectedChanges({ limit: 100 })
  const { data: campaigns = [] }          = useCampaigns()
  const { data: opportunities = [] }      = useOpportunities({ limit: 200 })
  const { data: profile }                 = useProfile()
  const { metaIntegration }               = useMetaIntegration()
  const { googleIntegration }             = useGoogleAdsIntegration()

  // score-opportunities links each opportunity to its source change (and to
  // sibling changes it was grouped with)
  const opportunityByChangeId = useMemo(() => {
    const map = new Map<string, Opportunity>()
    for (const o of opportunities) {
      const meta = (o.metadata ?? {}) as { source_change_id?: string; sibling_change_ids?: string[] }
      for (const id of meta.sibling_change_ids ?? []) if (!map.has(id)) map.set(id, o)
      if (meta.source_change_id) map.set(meta.source_change_id, o)
    }
    return map
  }, [opportunities])

  const campaignByChangeId = useMemo(() => {
    const map = new Map<string, Campaign>()
    for (const c of campaigns) {
      if (c.change_id) map.set(c.change_id, c)
    }
    return map
  }, [campaigns])

  const visibleSignals = useMemo(() => {
    let list = changes.filter(c => {
      if (c.change_type === 'content_change' && /~\s*0\s+new lines/i.test(c.description ?? '')) {
        return false
      }
      return true
    })
    if (signalFilter === 'high') list = list.filter(c => c.severity === 'high')
    else if (signalFilter !== 'all') list = list.filter(c => c.change_type === signalFilter)
    return list.slice(0, 50)
  }, [changes, signalFilter])

  function handleLaunch(change: DetectedChangeWithCompetitor) {
    setInterceptTarget(change)
  }

  const targetHeadlines = interceptTarget ? genHeadlines(interceptTarget, profile?.industry) : null

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary mb-1">Counter Campaigns</h1>
          <p className="text-sm text-on-surface-variant">
            Every competitor move, with an AI counter-campaign ready to launch.
          </p>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {([
          { id: 'all',             label: 'All' },
          { id: 'high',            label: 'High Threat' },
          { id: 'price_change',    label: 'Price Changes' },
          { id: 'promotion',       label: 'Promotions' },
          { id: 'campaign_launch', label: 'Campaign Launches' },
        ] as const).map(f => (
          <button
            key={f.id}
            onClick={() => setSignalFilter(f.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
              signalFilter === f.id
                ? 'bg-primary text-white shadow-soft'
                : 'bg-surface-card border border-outline-variant text-on-surface-variant hover:border-primary/40'
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-on-surface-variant inline-flex items-center gap-1">
          <HelpCircle size={12} />
          Showing {visibleSignals.length} threat{visibleSignals.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Feed */}
      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : visibleSignals.length === 0 ? (
        <EmptyState
          icon={Zap}
          title="No signals yet"
          description="Add competitors and monitor their pages — when they make a move, it appears here."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {visibleSignals.map(c => (
            <CampaignSignalRow
              key={c.id}
              change={c}
              activeCampaign={campaignByChangeId.get(c.id) ?? null}
              opportunity={opportunityByChangeId.get(c.id) ?? null}
              ownIndustry={profile?.industry}
              onCounter={() => handleLaunch(c)}
            />
          ))}
        </div>
      )}

      {/* Campaign modal — pre-filled with connected channels + realistic default budget */}
      {interceptTarget && targetHeadlines && (() => {
        const opp = opportunityByChangeId.get(interceptTarget.id)
        const minMeta = minDailyForCurrency(metaIntegration?.currency)
        const fallbackBudget = Math.max(minMeta * 5, 5)
        const connectedChannels = [
          metaIntegration ? 'meta' : null,
          googleIntegration ? 'google' : null,
        ].filter(Boolean) as string[]
        return (
          <CampaignModal
            change={interceptTarget}
            open
            onClose={() => setInterceptTarget(null)}
            opportunityHint={opp ? {
              title: opp.title,
              recommended_budget: opp.recommended_budget,
              expected_leads: opp.expected_leads,
              estimated_cpc: opp.estimated_cpc,
              estimated_cpl: opp.estimated_cpl,
              confidence: opp.confidence,
              industry: opp.industry,
            } : undefined}
            counterHint={{
              budget:      opp?.recommended_budget ?? fallbackBudget,
              channels:    connectedChannels.length > 0 ? connectedChannels : ['meta'],
              headline:    targetHeadlines[0],
              primaryText: genPrimaryText(interceptTarget),
              offer:       genOffer(interceptTarget),
            }}
          />
        )
      })()}
    </div>
  )
}
