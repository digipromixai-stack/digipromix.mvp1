import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Rocket, Loader2, Copy, Check, Zap, Globe,
  Search, CheckCircle2, ChevronDown, ChevronUp, X,
  ExternalLink, Link2, Euro, Layout, Sparkles, Shield,
  Pencil, Save, Plus, RotateCcw, AlertTriangle, FileText,
} from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { invokeFunction, supabase } from '../../lib/supabase'
import { buildMetaAdsManagerUrl, formatDecimal, formatShortDate } from '../../lib/utils'
import { FacebookAdPreview } from './FacebookAdPreview'
import { useQueryClient } from '@tanstack/react-query'
import { useMetaIntegration, useGoogleAdsIntegration, minDailyForCurrency, currencySymbol } from '../../hooks/useAdIntegrations'
import { useClients } from '../../hooks/useClients'
import { useProfile, isProfileComplete } from '../../hooks/useProfile'
import { useAuth } from '../../contexts/AuthContext'
import type { Campaign, LandingTemplate } from '../../types/database.types'
import type { DetectedChangeWithCompetitor } from '../../types/database.types'
import { confidenceLevel } from '../ui/MetricMeta'

// ── Template options ──────────────────────────────────────────────────────────

const TEMPLATES: { id: LandingTemplate; label: string; desc: string; accent: string }[] = [
  { id: 'default',        label: 'Default',        desc: 'Dark, bold — works for any industry',  accent: 'bg-slate-700'   },
  { id: 'healthcare',     label: 'Healthcare',      desc: 'Clean blue/white, trust-focused',       accent: 'bg-blue-500'    },
  { id: 'real-estate',    label: 'Real Estate',     desc: 'Warm amber, premium property feel',     accent: 'bg-amber-500'   },
  { id: 'education',      label: 'Education',       desc: 'Purple/violet, academic style',         accent: 'bg-violet-500'  },
  { id: 'local-services', label: 'Local Services',  desc: 'Orange/red, friendly local business',  accent: 'bg-orange-500'  },
]

interface Props {
  change?: DetectedChangeWithCompetitor | null
  initialCampaign?: Campaign | null
  open: boolean
  onClose: (launched?: boolean) => void
  // MVP 2.0 — when launched from an opportunity card, the radar already
  // computed a recommended budget + expected leads. Surfacing them as
  // pre-fill hints makes the "Launch Campaign" flow 1-click instead of
  // "fill in everything from scratch."
  opportunityHint?: {
    title?:              string
    recommended_budget?: number | null
    expected_leads?:     number | null
    estimated_cpc?:      number | null
    estimated_cpl?:      number | null
    confidence?:         number | null
    industry?:           string | null
  }
  // Passed from CounterPlayPanel — pre-fills budget, channels, and shows
  // panel-computed content in the generate step for continuity.
  counterHint?: {
    budget:      number
    channels:    string[]
    headline:    string
    primaryText: string
    offer:       string
  }
}

type Step = 'generate' | 'preview' | 'posted'

const CHANNELS = [
  { id: 'google', label: 'Google Ads', icon: Search, color: 'text-blue-600'   },
  { id: 'meta',   label: 'Meta Ads',   icon: Globe,  color: 'text-indigo-600' },
]

function sanitizeChannels(channels: string[] | null | undefined): string[] {
  return (channels ?? []).filter(c => c !== 'instagram')
}

const META_OBJECTIVES = [
  { id: 'OUTCOME_TRAFFIC',    label: 'Traffic — Link clicks to your landing page' },
  { id: 'OUTCOME_AWARENESS',  label: 'Awareness — Reach people in your local area' },
  { id: 'OUTCOME_ENGAGEMENT', label: 'Engagement — Promote Page post interaction' },
]

const EU_DSA_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO',
])

type PagePostItem = {
  id: string
  message?: string
  created_time?: string
  full_picture?: string
  permalink_url?: string
  status_type?: string
  attachments?: { data?: Array<{ type?: string; url?: string; unshimmed_url?: string }> }
}

function postHasExternalLink(post: PagePostItem | undefined): boolean {
  if (!post) return false
  if (post.status_type === 'shared_story') return true
  const atts = post.attachments?.data ?? []
  return atts.some((a) => {
    if (a.type === 'share') return true
    const u = a.unshimmed_url || a.url || ''
    return /^https?:\/\//i.test(u) && !/^https?:\/\/(www\.)?facebook\.com\//i.test(u)
  })
}

function inferCountryFromWebsite(websiteUrl: string | null | undefined): string {
  if (!websiteUrl) return 'DE'
  try {
    const host = new URL(/^https?:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`).hostname.toLowerCase()
    if (host.endsWith('.de')) return 'DE'
    if (host.endsWith('.at')) return 'AT'
    if (host.endsWith('.ch')) return 'CH'
    if (host.endsWith('.uk') || host.endsWith('.co.uk')) return 'GB'
    if (host.endsWith('.fr')) return 'FR'
    if (host.endsWith('.nl')) return 'NL'
  } catch { /* ignore */ }
  return 'DE'
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
      className="text-gray-400 hover:text-gray-600 p-1 rounded"
    >
      {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
    </button>
  )
}

function Field({ label, value, multiline }: { label: string; value: string; multiline?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const isLong = value.length > 120
  const display = isLong && !expanded ? value.slice(0, 120) + '…' : value
  return (
    <div className="bg-gray-50 rounded-lg p-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
        <CopyButton text={value} />
      </div>
      <p className={`text-sm text-gray-800 leading-relaxed ${multiline ? 'whitespace-pre-wrap' : ''}`}>{display}</p>
      {isLong && (
        <button onClick={() => setExpanded(e => !e)} className="text-xs text-primary mt-1 flex items-center gap-0.5">
          {expanded ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> Show more</>}
        </button>
      )}
    </div>
  )
}

export function CampaignModal({ change = null, initialCampaign = null, open, onClose, opportunityHint, counterHint }: Props) {
  const qc = useQueryClient()
  const { metaIntegration, isExpired: metaExpired }    = useMetaIntegration()
  const { googleIntegration, isExpired: googleExpired }  = useGoogleAdsIntegration()
  const { businessId }         = useAuth()
  const { data: clients = [] } = useClients()
  const { data: profile }      = useProfile()

  const metaReady = !!metaIntegration && !metaExpired
  const googleReady = !!googleIntegration && !googleExpired
  const sanitizedHintChannels = sanitizeChannels(counterHint?.channels)
  const defaultChannels = sanitizedHintChannels.length
    ? sanitizedHintChannels
    : [metaIntegration ? 'meta' : null, googleIntegration ? 'google' : null].filter(Boolean) as string[]
  const initialChannels = defaultChannels.length > 0 ? defaultChannels : ['meta']
  const recommendedMetaBudget = Math.max(minDailyForCurrency(metaIntegration?.currency) * 5, 5)
  const initialBudget = String(initialCampaign?.daily_budget ?? recommendedMetaBudget)

  const [step, setStep]               = useState<Step>(initialCampaign ? 'preview' : 'generate')
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [campaign, setCampaign]       = useState<Campaign | null>(initialCampaign)
  const [selectedChannels, setSelectedChannels] = useState<string[]>(() => {
    const clean = sanitizeChannels(initialCampaign?.channels)
    return clean.length ? clean : initialChannels
  })
  const [posting, setPosting]         = useState(false)
  const [landingUrl, setLandingUrl]   = useState(
    initialCampaign?.landing_page_url || (initialCampaign?.slug ? `${window.location.origin}/lp/${initialCampaign.slug}` : ''),
  )
  const [metaResult, setMetaResult]   = useState<{ meta_campaign_id?: string; meta_account_id?: string } | null>(null)
  const [googleResult, setGoogleResult] = useState<{
    google_campaign_id?: string
    mode?: 'self' | 'managed'
    managed_account_id?: string | null
    billing?: { required: boolean; status?: string; url?: string } | null
  } | null>(null)
  // New fields
  const [template, setTemplate]       = useState<LandingTemplate>(initialCampaign?.template ?? 'default')
  const [dailyBudget, setDailyBudget] = useState(initialBudget)
  const [clientId, setClientId]       = useState(initialCampaign?.client_id ?? '')
  const [imageUrl, setImageUrl]       = useState('')
  const [insights, setInsights]       = useState<{ competitor_offer?: string; offer_justification?: string } | null>(null)
  // Standalone campaign brief (when opened from + New Campaign without a competitor signal)
  const [topic, setTopic]             = useState('')
  const [audience, setAudience]       = useState('')
  // Launch mode per channel: 'self' = user's connected account, 'managed' = DigiPromix runs it via MCC
  const [launchModes, setLaunchModes] = useState<Record<string, 'self' | 'managed'>>({
    meta:   metaReady ? 'self' : 'managed',
    google: googleReady ? 'self' : 'managed',
  })
  const [managedBusinessName, setManagedBusinessName] = useState('')
  // Meta "Use an existing post" state
  const [postMode, setPostMode]             = useState<'new' | 'existing'>('new')
  const [pagePosts, setPagePosts]           = useState<PagePostItem[]>([])
  const [pagePicture, setPagePicture]       = useState<string | null>(null)
  const [loadingPosts, setLoadingPosts]     = useState(false)
  const [postsError, setPostsError]         = useState<string | null>(null)
  const [selectedPostId, setSelectedPostId] = useState('')
  // Meta EU DSA beneficiary & payer (saved per ad account)
  const [dsaBeneficiary, setDsaBeneficiary]           = useState('')
  const [dsaPayor, setDsaPayor]                       = useState('')
  const [dsaLoading, setDsaLoading]                   = useState(false)
  const [dsaEditing, setDsaEditing]                   = useState(false)
  const [dsaSaving, setDsaSaving]                     = useState(false)
  const [dsaDraftBeneficiary, setDsaDraftBeneficiary] = useState('')
  const [dsaDraftPayor, setDsaDraftPayor]             = useState('')
  // Editable Meta targeting & objective (Item 3)
  const [targetCity, setTargetCity]         = useState(initialCampaign?.target_city ?? '')
  const [targetCountry, setTargetCountry]   = useState(initialCampaign?.target_country ?? 'DE')
  const [targetRadiusKm, setTargetRadiusKm] = useState(String(initialCampaign?.target_radius_km ?? 25))
  const [ageMin, setAgeMin]                 = useState(String(initialCampaign?.target_age_min ?? 18))
  const [ageMax, setAgeMax]                 = useState(String(initialCampaign?.target_age_max ?? 65))
  const [metaObjective, setMetaObjective]   = useState(
    initialCampaign?.meta_objective === 'OUTCOME_ENGAGEMENT' ? 'OUTCOME_TRAFFIC' : (initialCampaign?.meta_objective ?? 'OUTCOME_TRAFFIC'),
  )
  // Mandatory review checkbox replacing forced-edit check (Item 2)
  const [reviewedAdText, setReviewedAdText] = useState(false)
  // Confirm "Save as draft or discard?" when closing an unposted draft (Item 10)
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false)
  const [closingAction, setClosingAction]       = useState(false)

  // Keep defaults aligned when opening modal or resuming an existing draft
  useEffect(() => {
    if (!open) return
    setLaunchModes({
      meta:   metaReady ? 'self' : 'managed',
      google: googleReady ? 'self' : 'managed',
    })
    const sanitizedHint = sanitizeChannels(counterHint?.channels)
    const ch = sanitizedHint.length
      ? sanitizedHint
      : [metaIntegration ? 'meta' : null, googleIntegration ? 'google' : null].filter(Boolean) as string[]
    const resolvedChannels = ch.length > 0 ? ch : ['meta']

    if (initialCampaign) {
      setCampaign(initialCampaign)
      setStep('preview')
      setTemplate(initialCampaign.template ?? 'default')
      setClientId(initialCampaign.client_id ?? '')
      setDailyBudget(String(initialCampaign.daily_budget ?? recommendedMetaBudget))
      const cleanInitChannels = sanitizeChannels(initialCampaign.channels)
      setSelectedChannels(cleanInitChannels.length ? cleanInitChannels : resolvedChannels)
      setLandingUrl(
        initialCampaign.landing_page_url ||
        (initialCampaign.slug ? `${window.location.origin}/lp/${initialCampaign.slug}` : ''),
      )
      setTargetCity(initialCampaign.target_city ?? profile?.city ?? '')
      setTargetCountry(initialCampaign.target_country ?? inferCountryFromWebsite(profile?.website_url))
      setTargetRadiusKm(String(initialCampaign.target_radius_km ?? 25))
      setAgeMin(String(initialCampaign.target_age_min ?? 18))
      setAgeMax(String(initialCampaign.target_age_max ?? 65))
      setPostMode('new')
      setMetaObjective(
        initialCampaign.meta_objective === 'OUTCOME_ENGAGEMENT'
          ? 'OUTCOME_TRAFFIC'
          : (initialCampaign.meta_objective ?? 'OUTCOME_TRAFFIC'),
      )
      setReviewedAdText(false)
      return
    }
    if (step === 'generate') {
      setSelectedChannels(resolvedChannels)
      setDailyBudget(String(recommendedMetaBudget))
      setTargetCity(profile?.city ?? '')
      setTargetCountry(inferCountryFromWebsite(profile?.website_url))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCampaign?.id, metaReady, googleReady])

  // Prefill Meta DSA beneficiary & payer per ad account
  useEffect(() => {
    if (!open || !metaReady || !metaIntegration?.account_id) return
    const accountId = metaIntegration.account_id
    const cacheKey = `digipromix_dsa_${accountId}`
    let cached: { beneficiary?: string; payor?: string } | null = null
    try {
      const raw = localStorage.getItem(cacheKey)
      if (raw) cached = JSON.parse(raw) as { beneficiary?: string; payor?: string }
    } catch { /* ignore storage errors */ }

    const profileBiz = profile?.business_name?.trim() ?? ''
    if (cached?.beneficiary || cached?.payor) {
      setDsaBeneficiary(cached.beneficiary ?? profileBiz)
      setDsaPayor(cached.payor ?? profileBiz)
    } else if (profileBiz) {
      setDsaBeneficiary(prev => prev || profileBiz)
      setDsaPayor(prev => prev || profileBiz)
    }

    let cancelled = false
    setDsaLoading(true)
    invokeFunction<{ beneficiary?: string; payor?: string }>('meta-oauth', { action: 'dsa_defaults' })
      .then(({ data }) => {
        if (cancelled) return
        const b = data?.beneficiary?.trim() || cached?.beneficiary?.trim() || profileBiz
        const p = data?.payor?.trim() || cached?.payor?.trim() || profileBiz
        setDsaBeneficiary(b)
        setDsaPayor(p)
        if (b && p) {
          try { localStorage.setItem(cacheKey, JSON.stringify({ beneficiary: b, payor: p })) } catch { /* ignore */ }
        }
      })
      .catch(() => { /* keep fallback */ })
      .finally(() => { if (!cancelled) setDsaLoading(false) })

    return () => { cancelled = true }
  }, [open, metaReady, metaIntegration?.account_id, profile?.business_name])

  const saveDsaDetails = async () => {
    const b = dsaDraftBeneficiary.trim().slice(0, 512)
    const p = dsaDraftPayor.trim().slice(0, 512)
    if (!b || !p) {
      setError('Meta needs the advertiser and payer name for ads shown in the EU.')
      return
    }
    setDsaSaving(true)
    setError(null)
    try {
      if (metaIntegration?.account_id) {
        try {
          localStorage.setItem(`digipromix_dsa_${metaIntegration.account_id}`, JSON.stringify({ beneficiary: b, payor: p }))
        } catch { /* ignore */ }
        await invokeFunction('meta-oauth', {
          action: 'save_dsa',
          account_id: metaIntegration.account_id,
          dsa_beneficiary: b,
          dsa_payor: p,
        })
      }
      setDsaBeneficiary(b)
      setDsaPayor(p)
      setDsaEditing(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save advertiser details.')
    } finally {
      setDsaSaving(false)
    }
  }

  const loadPagePosts = async () => {
    if (!metaIntegration?.page_id) return
    setLoadingPosts(true)
    setPostsError(null)
    try {
      const { data, error: fnErr } = await invokeFunction<{
        page_picture?: string | null
        posts?: PagePostItem[]
      }>('meta-oauth', { action: 'page_posts', page_id: metaIntegration.page_id })
      if (fnErr) throw fnErr
      if (data?.page_picture) setPagePicture(data.page_picture)
      const posts = data?.posts ?? []
      setPagePosts(posts)
      if (posts.length > 0 && !selectedPostId) setSelectedPostId(posts[0].id)
    } catch (e) {
      setPostsError(e instanceof Error ? e.message : 'Could not load Page posts')
    } finally {
      setLoadingPosts(false)
    }
  }

  // ── Inline editor state ───────────────────────────────────────────────────
  const [editing,    setEditing]    = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editSaved,  setEditSaved]  = useState(false)
  const [newKeyword, setNewKeyword] = useState('')
  // Local editable copy — seeded from campaign when edit mode opens
  const [draft, setDraft] = useState<{
    headline:            string
    ad_copy:             string
    offer:               string
    social_copy:         string
    keywords:            string[]
    landing_page_title:  string
    landing_page_body:   string
    landing_page_cta:    string
  } | null>(null)

  function openEditor() {
    if (!campaign) return
    setDraft({
      headline:           campaign.headline            ?? '',
      ad_copy:            campaign.ad_copy             ?? '',
      offer:              campaign.offer               ?? '',
      social_copy:        campaign.social_copy         ?? '',
      keywords:           campaign.keywords            ?? [],
      landing_page_title: campaign.landing_page_title ?? '',
      landing_page_body:  campaign.landing_page_body  ?? '',
      landing_page_cta:   campaign.landing_page_cta   ?? '',
    })
    setEditing(true)
    setEditSaved(false)
  }

  function cancelEditor() {
    setEditing(false)
    setDraft(null)
    setNewKeyword('')
  }

  async function persistEdits(): Promise<Campaign | null> {
    if (!campaign || !draft) return campaign
    const updateFields = {
      headline:            draft.headline,
      ad_copy:             draft.ad_copy,
      offer:               draft.offer || null,
      social_copy:         draft.social_copy || null,
      keywords:            draft.keywords,
      landing_page_title:  draft.landing_page_title || null,
      landing_page_body:   draft.landing_page_body || null,
      landing_page_cta:    draft.landing_page_cta || null,
    }
    const { data: updatedRow, error } = await supabase
      .from('campaigns')
      .update(updateFields)
      .eq('id', campaign.id)
      .select()
      .single()
    if (error) throw error
    const nextCampaign = (updatedRow as Campaign | null) ?? { ...campaign, ...updateFields }
    setCampaign(nextCampaign)
    qc.invalidateQueries({ queryKey: ['campaigns'] })
    return nextCampaign
  }

  async function saveEdits() {
    if (!campaign || !draft) return
    setSavingEdit(true)
    try {
      await persistEdits()
      setEditSaved(true)
      setEditing(false)
      setDraft(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSavingEdit(false)
    }
  }

  function addKeyword() {
    const kw = newKeyword.trim()
    if (!kw || !draft) return
    if (!draft.keywords.includes(kw)) {
      setDraft({ ...draft, keywords: [...draft.keywords, kw] })
    }
    setNewKeyword('')
  }

  function removeKeyword(kw: string) {
    if (!draft) return
    setDraft({ ...draft, keywords: draft.keywords.filter(k => k !== kw) })
  }

  const resetAndClose = (wasLaunched = false) => {
    setStep('generate'); setError(null); setCampaign(null); setMetaResult(null); setGoogleResult(null)
    setTemplate('default')
    setDailyBudget(initialBudget)
    setSelectedChannels(initialChannels)
    setLandingUrl('')
    setClientId(''); setImageUrl(''); setInsights(null)
    setTopic(''); setAudience('')
    setEditing(false); setDraft(null); setEditSaved(false)
    setPostMode('new'); setSelectedPostId(''); setPostsError(null); setMetaObjective('OUTCOME_TRAFFIC')
    setDsaEditing(false)
    setReviewedAdText(false); setConfirmCloseOpen(false)
    setLaunchModes({ meta: metaReady ? 'self' : 'managed', google: googleReady ? 'self' : 'managed' })
    setManagedBusinessName('')
    onClose(wasLaunched)
  }

  const handleClose = () => {
    if (step === 'posted') {
      resetAndClose(true)
      return
    }
    if (step === 'preview' && campaign && campaign.status === 'draft') {
      setConfirmCloseOpen(true)
      return
    }
    resetAndClose(false)
  }

  const handleSaveDraftAndClose = async () => {
    if (!campaign) { resetAndClose(false); return }
    setClosingAction(true)
    try {
      if (editing && draft) await persistEdits()
      const budgetVal = dailyBudget ? parseFloat(dailyBudget) : null
      await supabase
        .from('campaigns')
        .update({
          daily_budget: Number.isFinite(budgetVal) ? budgetVal : null,
          channels: selectedChannels,
          template,
          landing_page_url: landingUrl || null,
          client_id: clientId || null,
        })
        .eq('id', campaign.id)
      qc.invalidateQueries({ queryKey: ['campaigns'] })
    } finally {
      setClosingAction(false)
      resetAndClose(false)
    }
  }

  const handleDiscardDraftAndClose = async () => {
    if (campaign && !initialCampaign && campaign.status === 'draft') {
      setClosingAction(true)
      try {
        await supabase.from('campaigns').delete().eq('id', campaign.id)
        qc.invalidateQueries({ queryKey: ['campaigns'] })
      } finally {
        setClosingAction(false)
      }
    }
    resetAndClose(false)
  }

  const generate = async (regenerateCampaignId?: string | null) => {
    if (!isProfileComplete(profile)) {
      setError('Please complete your business profile (name, website, industry, city, main offer, selling point) in Settings before generating campaigns.')
      return
    }
    setLoading(true); setError(null); setReviewedAdText(false)
    try {
      const { data, error: fnError } = await invokeFunction<{
        campaign: Campaign
        insights?: { competitor_offer?: string; offer_justification?: string; suggested_template?: string }
      }>(
        'generate-campaign',
        change
          ? { change_id: change.id, campaign_id: regenerateCampaignId || null }
          : { campaign_id: regenerateCampaignId || null, topic: topic.trim() || null, audience: audience.trim() || null },
      )
      if (fnError) throw fnError
      if (!data?.campaign) throw new Error('No campaign returned')
      setCampaign(data.campaign)
      setLandingUrl(
        data.campaign.slug
          ? `${window.location.origin}/lp/${data.campaign.slug}`
          : (profile?.default_landing_page_url ?? ''),
      )
      if (data.insights) {
        setInsights({ competitor_offer: data.insights.competitor_offer, offer_justification: data.insights.offer_justification })
        if (data.insights.suggested_template) setTemplate(data.insights.suggested_template as LandingTemplate)
      }
      setStep('preview')
      // Fire predict-budget (non-blocking) — writes predictions back to DB and
      // updates the preview so the user sees estimated leads/CPC before launching.
      invokeFunction<{
        predicted_leads: number; predicted_cpc: number
        predicted_cpl: number; confidence_score: number
      }>('predict-budget', {
        campaign_id: data.campaign.id,
        daily_budget: Number(dailyBudget) || undefined,
        days: 7,
      }).then(({ data: pred }) => {
        if (pred) {
          setCampaign(prev => prev ? {
            ...prev,
            predicted_leads:  pred.predicted_leads,
            predicted_cpc:    pred.predicted_cpc,
            predicted_cpl:    pred.predicted_cpl,
            confidence_score: pred.confidence_score,
          } : prev)
        }
      }).catch(() => { /* non-fatal — predictions are best-effort */ })
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Generation failed. Check that GEMINI_API_KEY is configured.')
    } finally { setLoading(false) }
  }

  const toggleChannel = (id: string) =>
    setSelectedChannels(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])

  const postCampaign = async () => {
    if (!campaign) return

    if (!reviewedAdText) {
      setError('Please tick "I have reviewed the ad text" before posting.')
      return
    }

    setPosting(true); setError(null)
    try {
      // Flush any open inline edits so every output (Meta, Google, Social, Landing Page)
      // receives the edited text even if the user didn't click Save separately.
      let activeCampaign = campaign
      if (editing && draft) {
        const saved = await persistEdits()
        if (saved) activeCampaign = saved
        setEditing(false)
        setDraft(null)
        setEditSaved(true)
      }

      // A launch happens when channel selected AND (managed mode OR self mode with connected integration)
      const metaWillLaunch =
        selectedChannels.includes('meta') &&
        (launchModes.meta === 'managed' || !!metaIntegration)
      const googleWillLaunch =
        selectedChannels.includes('google') &&
        (launchModes.google === 'managed' || !!googleIntegration)

      if (selectedChannels.includes('meta') && launchModes.meta === 'self' && metaExpired) {
        setError('Your Meta connection has expired. Please reconnect in Settings before launching.')
        setPosting(false)
        return
      }
      if (selectedChannels.includes('google') && launchModes.google === 'self' && googleExpired) {
        setError('Your Google Ads connection has expired. Please reconnect in Settings before launching.')
        setPosting(false)
        return
      }

      const usingExistingPost = metaWillLaunch && launchModes.meta === 'self' && postMode === 'existing'
      if (metaWillLaunch && metaObjective === 'OUTCOME_ENGAGEMENT' && !usingExistingPost) {
        setError('Engagement objective is only for promoting an existing Facebook Page post. Switch objective to "Traffic — Link clicks" or select "Use an existing post".')
        setPosting(false)
        return
      }
      if (usingExistingPost && !selectedPostId) {
        setError('Please select a published Facebook Page post to promote, or switch back to "Create new ad".')
        setPosting(false)
        return
      }

      if ((metaWillLaunch && !usingExistingPost) || googleWillLaunch) {
        try {
          const u = new URL(landingUrl.trim())
          if (!['http:', 'https:'].includes(u.protocol) || /example\.com$/i.test(u.hostname)) {
            setError('Landing page URL must be a real https:// URL (not example.com).')
            setPosting(false)
            return
          }
        } catch {
          setError('Enter a valid landing page URL before launching.')
          setPosting(false)
          return
        }
      }

      if (metaWillLaunch) {
        const currency  = metaIntegration?.currency ?? null
        const minBudget = minDailyForCurrency(currency)
        const n = Number(dailyBudget)
        if (!Number.isFinite(n) || n < minBudget) {
          setError(`Daily budget must be at least ${minBudget} ${currency ?? ''} for your Meta account.`)
          setPosting(false)
          return
        }
      }

      const anyManaged =
        (selectedChannels.includes('meta')   && launchModes.meta   === 'managed') ||
        (selectedChannels.includes('google') && launchModes.google === 'managed')

      const parsedRadius = Math.min(80, Math.max(17, Number(targetRadiusKm) || 25))
      const parsedAgeMin = Math.min(65, Math.max(18, Number(ageMin) || 18))
      const parsedAgeMax = Math.min(65, Math.max(parsedAgeMin, Number(ageMax) || 65))
      const parsedCountry = (targetCountry || 'DE').trim().toUpperCase()

      const effectiveDsaBeneficiary = (dsaEditing ? dsaDraftBeneficiary : dsaBeneficiary).trim().slice(0, 512)
      const effectiveDsaPayor = (dsaEditing ? dsaDraftPayor : dsaPayor).trim().slice(0, 512)
      if (metaWillLaunch && launchModes.meta === 'self' && EU_DSA_COUNTRIES.has(parsedCountry)) {
        if (!effectiveDsaBeneficiary || !effectiveDsaPayor) {
          setError('Meta needs the advertiser and payer name for ads shown in the EU.')
          setDsaDraftBeneficiary(effectiveDsaBeneficiary)
          setDsaDraftPayor(effectiveDsaPayor)
          setDsaEditing(true)
          setPosting(false)
          return
        }
        if (metaIntegration?.account_id) {
          try {
            localStorage.setItem(
              `digipromix_dsa_${metaIntegration.account_id}`,
              JSON.stringify({ beneficiary: effectiveDsaBeneficiary, payor: effectiveDsaPayor }),
            )
          } catch { /* ignore */ }
        }
        if (dsaEditing) {
          setDsaBeneficiary(effectiveDsaBeneficiary)
          setDsaPayor(effectiveDsaPayor)
          setDsaEditing(false)
        }
      }

      let whatsappNumber: string | null = null
      if (businessId) {
        const { data: ap } = await supabase
          .from('alert_preferences')
          .select('whatsapp_number')
          .eq('user_id', businessId)
          .maybeSingle()
        whatsappNumber = (ap as { whatsapp_number?: string | null } | null)?.whatsapp_number?.trim() || null
      }

      const baseUpdate: Record<string, unknown> = {
        status: 'paused',
        channels: selectedChannels,
        landing_page_url: landingUrl || null,
        published: true,
        template,
        daily_budget: dailyBudget ? parseFloat(dailyBudget) : null,
        client_id: clientId || null,
        launch_mode: anyManaged ? 'managed' : 'self',
        managed_business_name: anyManaged ? (managedBusinessName || null) : null,
        managed_provision_status: anyManaged ? 'pending' : 'not_required',
        target_city: targetCity.trim() || null,
        target_country: parsedCountry,
        target_radius_km: parsedRadius,
        target_age_min: parsedAgeMin,
        target_age_max: parsedAgeMax,
        meta_objective: metaObjective,
        advertiser_impressum_url: profile?.advertiser_impressum_url?.trim() || null,
        advertiser_privacy_url: profile?.advertiser_privacy_url?.trim() || null,
        whatsapp_number: whatsappNumber,
      }
      const { error: dbUpdErr } = await supabase
        .from('campaigns')
        .update(baseUpdate)
        .eq('id', activeCampaign.id)
      if (dbUpdErr) {
        // Fallback if migration 024/025 columns aren't present yet
        for (const col of [
          'target_city', 'target_country', 'target_radius_km', 'target_age_min', 'target_age_max',
          'meta_objective', 'advertiser_impressum_url', 'advertiser_privacy_url', 'whatsapp_number',
        ]) {
          delete baseUpdate[col]
        }
        await supabase.from('campaigns').update(baseUpdate).eq('id', activeCampaign.id)
      }
      qc.invalidateQueries({ queryKey: ['campaigns'] })

      const budgetNum = dailyBudget ? Number(dailyBudget) : undefined

      if (metaWillLaunch) {
        const selectedPost = usingExistingPost ? pagePosts.find(p => p.id === selectedPostId) : undefined
        const { data, error: launchErr } = await invokeFunction<{ meta_campaign_id: string; meta_account_id?: string }>(
          'launch-meta-campaign',
          {
            campaign_id:      activeCampaign.id,
            landing_page_url: landingUrl || undefined,
            daily_budget_usd: budgetNum,   // backend treats this as account-currency units
            image_url:        usingExistingPost ? undefined : (imageUrl.trim() || undefined),
            existing_post_id: usingExistingPost ? selectedPostId : undefined,
            existing_post:    selectedPost ? {
              id: selectedPost.id,
              message: selectedPost.message ?? null,
              full_picture: selectedPost.full_picture ?? null,
              permalink_url: selectedPost.permalink_url ?? null,
              created_time: selectedPost.created_time ?? null,
            } : undefined,
            target_city:      targetCity.trim() || undefined,
            target_radius_km: parsedRadius,
            target_countries: [parsedCountry],
            age_min:          parsedAgeMin,
            age_max:          parsedAgeMax,
            objective:        metaObjective,
            dsa_beneficiary:  effectiveDsaBeneficiary || undefined,
            dsa_payor:        effectiveDsaPayor || undefined,
          }
        )
        if (launchErr) throw launchErr
        setMetaResult(data)
      }

      if (googleWillLaunch) {
        const { data, error: launchErr } = await invokeFunction<{
          google_campaign_id: string
          mode?: 'self' | 'managed'
          managed_account_id?: string | null
          billing?: { required: boolean; status?: string; url?: string } | null
        }>(
          'launch-google-ads-campaign',
          {
            campaign_id:      activeCampaign.id,
            landing_page_url: landingUrl || undefined,
            daily_budget_usd: budgetNum,
          }
        )
        if (launchErr) throw launchErr
        setGoogleResult(data)
      }

      await qc.invalidateQueries({ queryKey: ['campaigns'] })
      qc.invalidateQueries({ queryKey: ['meta_ad_creative', activeCampaign.id] })
      setStep('posted')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Post failed')
    } finally { setPosting(false) }
  }

  const metaSelected = selectedChannels.includes('meta')
  const googleSelected = selectedChannels.includes('google')

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={step === 'generate' ? (change ? 'Generate Counter-Campaign' : 'New Campaign') : step === 'preview' ? (campaign?.campaign_name ?? 'Campaign Ready') : 'Campaign Posted!'}
      size="xl"
    >
      {/* ── Step 1: Generate ──────────────────────────── */}
      {step === 'generate' && (
        <div className="space-y-4">
          {change ? (
            <div className="flex items-start gap-3 p-4 bg-orange-50 rounded-xl border border-orange-100">
              <Rocket size={18} className="text-orange-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-orange-800">{change.title}</p>
                <p className="text-xs text-orange-600 mt-0.5">{change.competitors?.name} · {change.change_type.replace('_', ' ')}</p>
                {change.description && <p className="text-xs text-orange-700 mt-1 line-clamp-2">{change.description}</p>}
              </div>
            </div>
          ) : (
            <div className="space-y-3 bg-indigo-tint border border-primary/15 rounded-xl p-4">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-primary" />
                <p className="text-sm font-semibold text-on-surface">
                  Create a campaign from your business profile
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Campaign goal or focus <span className="font-normal text-gray-400">(optional — uses your Main offer if blank)</span>
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  placeholder="e.g. Promote managed IT support for growing Berlin offices"
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Target audience <span className="font-normal text-gray-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={audience}
                  onChange={e => setAudience(e.target.value)}
                  placeholder="e.g. Managing directors & SME teams in Berlin"
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
          )}

          {/* Counter-play panel preview — shows the headline/offer already computed in the panel */}
          {counterHint && (
            <div className="rounded-xl border border-primary/10 bg-indigo-tint p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 mb-0.5">
                <Zap size={11} className="text-primary" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Counter-play preview</span>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">Headline</p>
                <p className="text-sm font-bold text-gray-900 leading-snug">{counterHint.headline}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">Your offer</p>
                <p className="text-xs font-semibold text-emerald-700">{counterHint.offer}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">Primary text</p>
                <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                  {counterHint.primaryText || 'Generating… (tailored to your business when you click Generate)'}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1 border-t border-primary/10">
                <span className="text-[10px] font-mono font-semibold text-primary">€{counterHint.budget}/day</span>
                <span className="text-gray-300">·</span>
                <span className="text-[10px] text-primary font-semibold">{counterHint.channels.map(c => c === 'meta' ? 'Meta' : 'Google').join(' + ')}</span>
                <span className="ml-auto text-[9px] text-on-surface-variant italic">AI will enrich this →</span>
              </div>
            </div>
          )}

          {/* MVP 2.0 — pre-fill panel from Opportunity Radar */}
          {opportunityHint && (opportunityHint.recommended_budget != null || opportunityHint.expected_leads != null) && (
            <div className="rounded-xl border border-secondary/20 bg-indigo-tint p-4">
              <div className="flex items-center gap-1.5 mb-2">
                <Sparkles size={13} className="text-secondary" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">AI Radar prediction</span>
                {opportunityHint.confidence != null && (
                  <span className="ml-auto text-[10px] text-secondary font-semibold">
                    {confidenceLevel(opportunityHint.confidence)} confidence
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {opportunityHint.recommended_budget != null && (
                  <div className="bg-white/70 rounded-lg p-2 text-center">
                    <div className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Recommended budget</div>
                    <div className="text-sm font-bold text-gray-900">€{opportunityHint.recommended_budget}/day</div>
                  </div>
                )}
                {opportunityHint.expected_leads != null && (
                  <div className="bg-white/70 rounded-lg p-2 text-center">
                    <div className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Estimated leads</div>
                    <div className="text-sm font-bold text-gray-900">{opportunityHint.expected_leads}</div>
                  </div>
                )}
                {opportunityHint.estimated_cpc != null && (
                  <div className="bg-white/70 rounded-lg p-2 text-center">
                    <div className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Est. CPC</div>
                    <div className="text-sm font-bold text-gray-900">€{formatDecimal(opportunityHint.estimated_cpc)}</div>
                  </div>
                )}
                {opportunityHint.estimated_cpl != null && (
                  <div className="bg-white/70 rounded-lg p-2 text-center">
                    <div className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Est. CPL</div>
                    <div className="text-sm font-bold text-gray-900">€{formatDecimal(opportunityHint.estimated_cpl)}</div>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-violet-700 mt-2">
                These are heuristic projections from the AI Opportunity Radar. Actual numbers depend on creative quality + targeting.
              </p>
            </div>
          )}

          {!isProfileComplete(profile) && (
            <div className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Complete your business profile</p>
                <p className="text-amber-700 mt-0.5">
                  Your business name and details are needed so the AI writes branded ads with your real company name instead of placeholders.
                </p>
                <Link to="/settings" className="inline-block mt-1.5 font-semibold text-primary underline">
                  Complete profile in Settings →
                </Link>
              </div>
            </div>
          )}

          <p className="text-sm text-gray-600">
            {change
              ? 'AI will analyse this competitor move and generate a tailored counter-campaign with headlines, ad copy, social content, and landing page text.'
              : 'AI will generate tailored headlines, ad copy, social content, and landing page copy using your business profile.'}
          </p>
          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-lg text-sm text-red-700">
              <X size={14} className="shrink-0 mt-0.5" />{error}
            </div>
          )}
          <Button onClick={() => void generate()} disabled={loading} className="w-full">
            {loading
              ? <><Loader2 size={14} className="animate-spin mr-2" />Generating campaign…</>
              : change
                ? <><Zap size={14} className="mr-2" />Generate Counter-Campaign</>
                : <><Zap size={14} className="mr-2" />Generate Campaign</>}
          </Button>
        </div>
      )}

      {/* ── Step 2: Preview ───────────────────────────── */}
      {step === 'preview' && campaign && (
        <div className="space-y-3">
          {campaign.competitor_event && (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">
                {campaign.change_id ? `Counter to: ${campaign.competitor_event}` : campaign.competitor_event}
              </span>
            </div>
          )}

          {/* Budget predictions (arrive shortly after generation via predict-budget) */}
          {(campaign.predicted_leads != null || campaign.predicted_cpc != null) && (
            <div className="rounded-xl border border-secondary/20 bg-indigo-tint p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <Sparkles size={12} className="text-violet-600" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                  AI Budget Prediction — 7-day outlook (@ {currencySymbol(metaIntegration?.currency)}{formatDecimal(Number(dailyBudget) || campaign.daily_budget || 10, 0)}/day)
                </span>
                {campaign.confidence_score != null && (
                  <span className="ml-auto text-[10px] text-violet-600 font-semibold">
                    {confidenceLevel(campaign.confidence_score)} confidence
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {campaign.predicted_leads != null && (
                  <div className="bg-white/70 rounded-lg p-2 text-center">
                    <div className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Est. leads</div>
                    <div className="text-sm font-bold text-gray-900">
                      {campaign.predicted_leads <= 0
                        ? '0'
                        : campaign.predicted_leads < 1
                          ? formatDecimal(campaign.predicted_leads, 1)
                          : Math.round(campaign.predicted_leads)}
                    </div>
                  </div>
                )}
                {campaign.predicted_cpc != null && (
                  <div className="bg-white/70 rounded-lg p-2 text-center">
                    <div className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Est. CPC</div>
                    <div className="text-sm font-bold text-gray-900">€{formatDecimal(campaign.predicted_cpc)}</div>
                  </div>
                )}
                {campaign.predicted_cpl != null && (
                  <div className="bg-white/70 rounded-lg p-2 text-center">
                    <div className="text-[9px] uppercase tracking-wide text-gray-400 mb-0.5">Est. cost/lead</div>
                    <div className="text-sm font-bold text-gray-900">€{formatDecimal(campaign.predicted_cpl)}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AI insights */}
          {insights && (insights.competitor_offer || insights.offer_justification) && (
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 space-y-1.5">
              {insights.competitor_offer && (
                <p className="text-xs text-amber-700">
                  <span className="font-semibold">{campaign.change_id ? 'Their offer:' : 'Market angle:'}</span> {insights.competitor_offer}
                </p>
              )}
              {insights.offer_justification && (
                <p className="text-xs text-amber-700">
                  <span className="font-semibold">Why you win:</span> {insights.offer_justification}
                </p>
              )}
            </div>
          )}

          {/* ── Edit / Save toolbar ─────────────────────────────────────── */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-gray-400">Review your AI-generated content before launching</p>
            <div className="flex items-center gap-2 shrink-0">
              {editSaved && !editing && (
                <span className="text-xs text-green-600 flex items-center gap-1">
                  <Check size={11} /> Saved
                </span>
              )}
              {editing ? (
                <>
                  <button
                    onClick={cancelEditor}
                    className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
                  >
                    <RotateCcw size={11} /> Cancel
                  </button>
                  <button
                    onClick={saveEdits}
                    disabled={savingEdit}
                    className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-primary text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {savingEdit ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}
                    {savingEdit ? 'Saving…' : 'Save changes'}
                  </button>
                </>
              ) : (
                <button
                  onClick={openEditor}
                  className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300"
                >
                  <Pencil size={11} /> Edit
                </button>
              )}
            </div>
          </div>

          {/* ── Ad content (view or edit) ────────────────────────────────── */}
          {editing && draft ? (
            <div className="space-y-3 border border-primary/20 bg-indigo-tint rounded-xl p-4">
              <p className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <Pencil size={11} /> Editing — changes save to DB and update your live landing page
              </p>

              {/* Headline */}
              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center justify-between mb-1">
                  Headline (Google Search — max 30 chars)
                  <span className={`font-mono ${draft.headline.length > 30 ? 'text-red-500' : 'text-gray-300'}`}>
                    {draft.headline.length}/30
                  </span>
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={draft.headline}
                  onChange={e => setDraft({ ...draft, headline: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                {draft.headline.length > 30 && (
                  <p className="text-[10px] text-orange-600 mt-0.5">Google Ads truncates headlines at 30 chars — first 30 will be used</p>
                )}
              </div>

              {/* Ad Copy */}
              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center justify-between mb-1">
                  Ad Copy (Google Description — max 90 chars)
                  <span className={`font-mono ${draft.ad_copy.length > 90 ? 'text-red-500' : 'text-gray-300'}`}>
                    {draft.ad_copy.length}/90
                  </span>
                </label>
                <textarea
                  rows={3}
                  value={draft.ad_copy}
                  onChange={e => setDraft({ ...draft, ad_copy: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                />
                {draft.ad_copy.length > 90 && (
                  <p className="text-[10px] text-orange-600 mt-0.5">Google Ads truncates descriptions at 90 chars — first 90 will be used</p>
                )}
              </div>

              {/* Offer */}
              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1 block">Offer</label>
                <input
                  type="text"
                  value={draft.offer}
                  onChange={e => setDraft({ ...draft, offer: e.target.value })}
                  placeholder="e.g. 20% off this week only"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              {/* Social Copy */}
              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1 block">
                  Social Post (Facebook)
                </label>
                <textarea
                  rows={3}
                  value={draft.social_copy}
                  onChange={e => setDraft({ ...draft, social_copy: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                />
              </div>

              {/* Keywords */}
              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5 block">
                  Keywords to target
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {draft.keywords.map(kw => (
                    <span key={kw} className="inline-flex items-center gap-1 text-xs bg-primary-container text-on-primary-container px-2 py-0.5 rounded-full font-medium">
                      {kw}
                      <button onClick={() => removeKeyword(kw)} className="hover:text-red-600 ml-0.5">
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newKeyword}
                    onChange={e => setNewKeyword(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addKeyword() } }}
                    placeholder="Add keyword…"
                    className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <button
                    onClick={addKeyword}
                    className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                  >
                    <Plus size={11} /> Add
                  </button>
                </div>
              </div>

              {/* Landing Page */}
              <div className="space-y-2 border-t border-primary/10 pt-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Landing Page</p>
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Hero Title</label>
                  <input
                    type="text"
                    value={draft.landing_page_title}
                    onChange={e => setDraft({ ...draft, landing_page_title: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Body Text</label>
                  <textarea
                    rows={3}
                    value={draft.landing_page_body}
                    onChange={e => setDraft({ ...draft, landing_page_body: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">CTA Button Text</label>
                  <input
                    type="text"
                    value={draft.landing_page_cta}
                    onChange={e => setDraft({ ...draft, landing_page_cta: e.target.value })}
                    placeholder="e.g. Get My Free Quote"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Google Search text */}
              {(selectedChannels.includes('google') || postMode !== 'existing') && (
                <div className="rounded-xl border border-gray-200 p-3 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                    <Search size={11} /> Google Search Ad Copy
                  </p>
                  <Field
                    label={`Google Headline (${campaign.headline.length}/30 chars${campaign.headline.length > 30 ? ' — exceeds limit' : ''})`}
                    value={campaign.headline}
                  />
                  <Field
                    label={`Google Description (${campaign.ad_copy.length}/90 chars${campaign.ad_copy.length > 90 ? ' — exceeds limit' : ''})`}
                    value={campaign.ad_copy}
                  />
                  {campaign.offer && <Field label="Offer" value={campaign.offer} />}
                </div>
              )}

              {/* Meta Ad text + live Facebook preview */}
              <div className="rounded-xl border border-indigo-200 bg-indigo-tint/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                    <Globe size={11} /> Meta Ad (Facebook)
                  </p>
                  {selectedChannels.includes('meta') && launchModes.meta === 'self' && postMode === 'existing' && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                      Existing Page Post
                    </span>
                  )}
                </div>
                {selectedChannels.includes('meta') && launchModes.meta === 'self' && postMode === 'existing' ? (() => {
                  const chosenPost = pagePosts.find(p => p.id === selectedPostId)
                  return chosenPost ? (
                    <div className="space-y-2">
                      <p className="text-xs text-indigo-900">
                        Your selected Facebook Page post will run as-is (AI-generated Meta text is not used).
                      </p>
                      <FacebookAdPreview
                        pageName={metaIntegration?.page_name ?? 'Facebook Page'}
                        pagePicture={pagePicture}
                        subtitle={chosenPost.created_time ? `Sponsored · Existing Page Post · ${formatShortDate(chosenPost.created_time)}` : 'Sponsored · Existing Facebook Page Post'}
                        primaryText={chosenPost.message || (chosenPost.full_picture ? '' : '(Post without text)')}
                        imageUrl={chosenPost.full_picture ?? null}
                        linkUrl={chosenPost.permalink_url || undefined}
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-indigo-900">
                      Promoting an existing Facebook Page post — choose a published post in the Meta Ad Creative section below.
                    </p>
                  )
                })() : (
                  <>
                    <Field label="Primary Text" value={campaign.social_copy || campaign.ad_copy} multiline />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Field label="Meta Headline" value={campaign.headline} />
                      <Field label="Call-to-action Button" value="Learn More" />
                    </div>
                    <FacebookAdPreview
                      pageName={metaIntegration?.page_name ?? profile?.business_name ?? 'Your Facebook Page'}
                      pagePicture={pagePicture}
                      primaryText={campaign.social_copy || campaign.ad_copy}
                      headline={campaign.headline}
                      offer={campaign.offer}
                      imageUrl={imageUrl.trim() || null}
                      linkUrl={landingUrl || undefined}
                      ctaLabel="Learn More"
                    />
                  </>
                )}
              </div>

              {campaign.keywords.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-3">
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide block mb-2">Keywords to target</span>
                  <div className="flex flex-wrap gap-1.5">
                    {campaign.keywords.map(kw => (
                      <span key={kw} className="text-xs bg-indigo-tint text-primary px-2 py-0.5 rounded-full font-medium">{kw}</span>
                    ))}
                  </div>
                </div>
              )}

              {campaign.landing_page_title && (
                <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide block">Landing Page</span>
                  <Field label="Hero Title" value={campaign.landing_page_title} />
                  {campaign.landing_page_body && <Field label="Body" value={campaign.landing_page_body} />}
                  {campaign.landing_page_cta && (
                    <span className="inline-block text-sm bg-green-600 text-white px-4 py-1.5 rounded-lg font-semibold">
                      {campaign.landing_page_cta}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Landing page template */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <Layout size={11} /> Landing page template
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TEMPLATES.map(({ id, label, desc, accent }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTemplate(id)}
                  className={`flex items-start gap-2 p-2.5 rounded-lg border text-left transition-colors ${
                    template === id
                      ? 'border-primary bg-indigo-tint'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full mt-0.5 shrink-0 ${accent}`} />
                  <div>
                    <p className={`text-xs font-semibold ${template === id ? 'text-primary' : 'text-gray-700'}`}>{label}</p>
                    <p className="text-[10px] text-gray-400 leading-snug mt-0.5">{desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Client assignment */}
          {clients.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Assign to client <span className="font-normal normal-case">(optional)</span></p>
              <select
                value={clientId}
                onChange={e => setClientId(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">No client</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}

          {/* Daily budget — currency-aware when Meta is connected */}
          {(() => {
            const currency = metaIntegration?.currency ?? null
            const minBudget = minDailyForCurrency(currency)
            const recommended = Math.max(minBudget * 5, 5)
            const isRequired = selectedChannels.includes('meta') && !!metaIntegration
            return (
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
                  <Euro size={11} /> Daily budget {isRequired
                    ? <span className="text-red-500 font-normal normal-case">(required for Meta launch)</span>
                    : <span className="font-normal normal-case">(optional)</span>}
                </p>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-mono">
                    {currency ?? '€'}
                  </span>
                  <input
                    type="number"
                    min={minBudget}
                    step={minBudget < 1 ? '0.1' : '1'}
                    value={dailyBudget}
                    onChange={e => setDailyBudget(e.target.value)}
                    placeholder={String(recommended)}
                    className={`w-full pl-12 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                      isRequired && dailyBudget && Number(dailyBudget) < minBudget
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-gray-200'
                    }`}
                  />
                </div>
                {currency ? (
                  <p className="text-[10px] text-gray-400 mt-1">
                    Your Meta account currency is <span className="font-semibold">{currency}</span>.
                    Meta requires at least <span className="font-semibold">{minBudget} {currency}/day</span>.
                    Recommended start: <span className="font-semibold">{recommended} {currency}/day</span>.
                  </p>
                ) : (
                  <p className="text-[10px] text-gray-400 mt-1">Saved for your records — doesn't auto-charge your ad accounts.</p>
                )}
                {isRequired && dailyBudget && Number(dailyBudget) < minBudget && (
                  <p className="text-[10px] text-red-600 mt-1 font-medium">
                    Below the {currency} minimum — Meta will reject this launch.
                  </p>
                )}
              </div>
            )
          })()}

          {/* Channels */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Post to channels</p>
            <div className="flex gap-2 flex-wrap">
              {CHANNELS.map(({ id, label, icon: Icon, color }) => {
                const active = selectedChannels.includes(id)
                return (
                  <button
                    key={id}
                    onClick={() => toggleChannel(id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
                      active ? 'border-primary bg-indigo-tint text-primary' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                    }`}
                  >
                    <Icon size={13} className={active ? color : 'text-gray-400'} />
                    {label}
                    {id === 'meta' && metaIntegration && (
                      <span className={`w-1.5 h-1.5 rounded-full ${metaExpired ? 'bg-red-500' : 'bg-green-400'}`} title={metaExpired ? 'Token Expired' : 'Connected'} />
                    )}
                    {id === 'google' && googleIntegration && (
                      <span className={`w-1.5 h-1.5 rounded-full ${googleExpired ? 'bg-red-500' : 'bg-green-400'}`} title={googleExpired ? 'Token Expired' : 'Connected'} />
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── Launch Mode chooser (per channel) ──────────────────────────
              Implements the "Connect or Let DigiPromix Run For You" UX flow.
              Removes the friction of forcing users to set up Google/Meta ad accounts. */}
          {(metaSelected || googleSelected) && (
            <div className="space-y-3">
              {metaSelected && (
                <div className="space-y-2.5">
                  <LaunchModeChooser
                    platform="Meta"
                    connected={!!metaIntegration}
                    isExpired={metaExpired}
                    mode={launchModes.meta ?? 'managed'}
                    pageName={metaIntegration?.page_name}
                    accountName={metaIntegration?.account_name ?? metaIntegration?.account_id}
                    onChange={mode => {
                      setLaunchModes(prev => ({ ...prev, meta: mode }))
                      if (mode === 'managed' && metaObjective === 'OUTCOME_ENGAGEMENT') {
                        setMetaObjective('OUTCOME_TRAFFIC')
                      }
                    }}
                  />

                  {/* Targeting & objective controls (Item 3) */}
                  {(launchModes.meta === 'self' || !metaIntegration) && (
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2.5">
                      <p className="text-xs font-semibold text-gray-700">Meta Campaign Objective &amp; Audience Targeting</p>
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-500 mb-1">Campaign objective</label>
                        <select
                          value={metaObjective}
                          onChange={e => setMetaObjective(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                        >
                          {META_OBJECTIVES
                            .filter(o => (launchModes.meta === 'self' && postMode === 'existing') || o.id !== 'OUTCOME_ENGAGEMENT')
                            .map(o => (
                              <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[11px] font-semibold text-gray-500 mb-1">Location (City)</label>
                          <input
                            type="text"
                            value={targetCity}
                            onChange={e => setTargetCity(e.target.value)}
                            placeholder="e.g. Berlin"
                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-500 mb-1">Radius (km)</label>
                          <select
                            value={targetRadiusKm}
                            onChange={e => setTargetRadiusKm(e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                          >
                            {[17, 25, 40, 60, 80].map(km => (
                              <option key={km} value={km}>{km} km</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-500 mb-1">Country</label>
                          <input
                            type="text"
                            maxLength={2}
                            value={targetCountry}
                            onChange={e => setTargetCountry(e.target.value.toUpperCase())}
                            placeholder="DE"
                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs uppercase focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-500 mb-1">Age range</label>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={18}
                              max={65}
                              value={ageMin}
                              onChange={e => setAgeMin(e.target.value)}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-center"
                            />
                            <span className="text-xs text-gray-400">–</span>
                            <input
                              type="number"
                              min={18}
                              max={65}
                              value={ageMax}
                              onChange={e => setAgeMax(e.target.value)}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs text-center"
                            />
                          </div>
                        </div>
                      </div>

                      {/* EU DSA Beneficiary & Payer */}
                      {metaReady && launchModes.meta === 'self' && (
                        <div className="pt-2 border-t border-gray-200 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-gray-600">
                              EU Ad Transparency (DSA)
                            </span>
                            {!dsaEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDsaDraftBeneficiary(dsaBeneficiary)
                                  setDsaDraftPayor(dsaPayor)
                                  setDsaEditing(true)
                                }}
                                className="text-[11px] text-primary underline font-medium"
                              >
                                Change
                              </button>
                            )}
                          </div>
                          {dsaEditing ? (
                            <div className="space-y-2 bg-white border border-gray-200 rounded-lg p-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                                    Advertiser (beneficiary)
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={512}
                                    value={dsaDraftBeneficiary}
                                    onChange={e => setDsaDraftBeneficiary(e.target.value)}
                                    placeholder="e.g. Glyco IT UG"
                                    className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                                    Paid by (payer)
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={512}
                                    value={dsaDraftPayor}
                                    onChange={e => setDsaDraftPayor(e.target.value)}
                                    placeholder="e.g. Glyco IT UG"
                                    className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                                  />
                                </div>
                              </div>
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDsaEditing(false)}
                                  disabled={dsaSaving}
                                  className="text-xs px-2.5 py-1 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void saveDsaDetails()}
                                  disabled={dsaSaving}
                                  className="text-xs px-2.5 py-1 rounded-md bg-primary text-white font-semibold hover:opacity-90 disabled:opacity-50"
                                >
                                  {dsaSaving ? 'Saving…' : 'Save'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11px] text-gray-600 flex flex-wrap gap-x-4 gap-y-1">
                              <span>
                                Advertiser (beneficiary):{' '}
                                <strong className="text-gray-800">
                                  {dsaLoading && !dsaBeneficiary ? 'Loading…' : (dsaBeneficiary || 'Not set')}
                                </strong>
                              </span>
                              <span>
                                Paid by (payer):{' '}
                                <strong className="text-gray-800">
                                  {dsaLoading && !dsaPayor ? 'Loading…' : (dsaPayor || 'Not set')}
                                </strong>
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
              {googleSelected && (
                <LaunchModeChooser
                  platform="Google Ads"
                  connected={!!googleIntegration}
                  isExpired={googleExpired}
                  mode={launchModes.google ?? 'managed'}
                  onChange={mode => setLaunchModes(prev => ({ ...prev, google: mode }))}
                />
              )}
            </div>
          )}

          {/* Managed-mode quick details (business name needed for MCC sub-account) */}
          {((metaSelected && launchModes.meta === 'managed') || (googleSelected && launchModes.google === 'managed')) && (
            <div className="bg-secondary-container border border-secondary/20 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-on-secondary-container">
                <Sparkles size={12} /> Done-for-you details
              </div>
              <input
                type="text"
                placeholder="Your business name (used to create the managed ad account)"
                value={managedBusinessName}
                onChange={e => setManagedBusinessName(e.target.value)}
                className="w-full bg-white border border-secondary/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
              />
              <p className="text-[11px] text-on-secondary-container leading-relaxed">
                Our team will provision a sub-account under our agency Manager (MCC) and launch your campaign within 24 hours.
                Billing stays in your name — we'll send you a one-time setup link when ready.
              </p>
            </div>
          )}

          {/* Landing page URL — required for any launch (self or managed) */}
          {(
            (metaSelected   && (launchModes.meta   === 'managed' || metaIntegration)) ||
            (googleSelected && (launchModes.google === 'managed' || googleIntegration))
          ) && (() => {
            const isValid = (() => {
              if (!landingUrl.trim()) return false
              try {
                const u = new URL(landingUrl.trim())
                return (u.protocol === 'https:' || u.protocol === 'http:') && !/example\.com$/i.test(u.hostname)
              } catch { return false }
            })()
            const landingUrlRequired = !(metaSelected && launchModes.meta === 'self' && postMode === 'existing' && !googleSelected)
            const showError = landingUrlRequired && landingUrl.length > 0 && !isValid
            return (
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                  Landing page URL {landingUrlRequired
                    ? <span className="text-red-500 font-normal">(required)</span>
                    : <span className="text-gray-400 font-normal">(optional for existing post)</span>}
                </label>
                <input
                  type="url"
                  placeholder="https://your-landing-page.com"
                  value={landingUrl}
                  onChange={e => setLandingUrl(e.target.value)}
                  className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                    showError ? 'border-red-300 bg-red-50/40' : 'border-gray-200'
                  }`}
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  {campaign?.slug && (
                    <>Tip: use your hosted landing page —{' '}
                    <button
                      type="button"
                      className="text-primary underline"
                      onClick={() => setLandingUrl(`${window.location.origin}/lp/${campaign.slug}`)}
                    >
                      use this campaign's /lp/{campaign.slug}
                    </button>
                    </>
                  )}
                </p>
                {showError && (
                  <p className="text-[10px] text-red-600 mt-1 font-medium">
                    Enter a valid https:// URL (not example.com).
                  </p>
                )}
              </div>
            )
          })()}

          {/* Meta Creative Source ("Create new ad" vs "Use an existing post") */}
          {metaSelected && launchModes.meta === 'self' && metaReady && metaIntegration?.page_id && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                  <FileText size={12} className="text-primary" /> Meta Ad Creative
                </p>
                <div className="flex rounded-lg border border-gray-200 bg-white overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPostMode('new')
                      if (metaObjective === 'OUTCOME_ENGAGEMENT') setMetaObjective('OUTCOME_TRAFFIC')
                    }}
                    className={`px-2.5 py-1 font-medium transition-colors ${postMode === 'new' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                  >
                    Create new ad
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPostMode('existing')
                      if (pagePosts.length === 0) void loadPagePosts()
                    }}
                    className={`px-2.5 py-1 font-medium transition-colors ${postMode === 'existing' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                  >
                    Use an existing post
                  </button>
                </div>
              </div>

              {postMode === 'existing' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-gray-500">
                    <span>Published posts from {metaIntegration.page_name ?? 'your Facebook Page'}</span>
                    <button type="button" onClick={loadPagePosts} className="text-primary underline">
                      Refresh posts
                    </button>
                  </div>
                  {loadingPosts ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500 py-2">
                      <Loader2 size={13} className="animate-spin" /> Loading published Page posts…
                    </div>
                  ) : postsError ? (
                    <p className="text-xs text-red-600">{postsError}</p>
                  ) : pagePosts.length === 0 ? (
                    <p className="text-xs text-gray-500">No published posts found on this Facebook Page yet.</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="max-h-48 overflow-y-auto space-y-1.5">
                        {pagePosts.map(post => {
                          const active = selectedPostId === post.id
                          return (
                            <button
                              key={post.id}
                              type="button"
                              onClick={() => setSelectedPostId(post.id)}
                              className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg text-xs transition-colors ${
                                active
                                  ? 'border-2 border-primary bg-indigo-tint ring-2 ring-primary/20'
                                  : 'border border-gray-200 bg-white hover:border-gray-300'
                              }`}
                            >
                              {post.full_picture && (
                                <img src={post.full_picture} alt="" className="w-10 h-10 rounded object-cover shrink-0" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-medium text-gray-800 line-clamp-2">
                                    {post.message || '(Post without text)'}
                                  </p>
                                  {active && (
                                    <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold bg-primary text-white px-2 py-0.5 rounded-full">
                                      <Check size={10} /> Selected
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-gray-400 mt-0.5">
                                  {post.created_time ? formatShortDate(post.created_time) : post.id} · ID {post.id}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>

                      {(() => {
                        const chosen = pagePosts.find(p => p.id === selectedPostId)
                        if (!chosen) return null
                        const missingLinkForTraffic =
                          metaObjective === 'OUTCOME_TRAFFIC' && !postHasExternalLink(chosen)
                        return (
                          <div className="space-y-2">
                            <p className="text-[11px] font-semibold text-gray-600">Selected post preview:</p>
                            <FacebookAdPreview
                              pageName={metaIntegration?.page_name ?? 'Facebook Page'}
                              pagePicture={pagePicture}
                              primaryText={chosen.message || '(Post without text)'}
                              imageUrl={chosen.full_picture ?? null}
                              linkUrl={chosen.permalink_url || undefined}
                            />
                            {missingLinkForTraffic && (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                                <span>
                                  This photo/text post has no website link, so Meta usually rejects it under the <strong>Traffic</strong> objective.
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setMetaObjective('OUTCOME_ENGAGEMENT')}
                                  className="shrink-0 font-semibold text-primary underline text-left sm:text-right"
                                >
                                  Switch to Engagement
                                </button>
                              </div>
                            )}
                          </div>
                        )
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Ad image URL — Meta (no SVG); shown when creating a new ad */}
          {metaSelected && (launchModes.meta === 'managed' || (metaIntegration && postMode === 'new')) && (
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">
                Ad image URL <span className="text-gray-400 font-normal">(optional — Meta will auto-scrape og:image if blank)</span>
              </label>
              <input
                type="url"
                placeholder="https://your-site.com/og-image.png"
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <p className="text-[10px] text-gray-400 mt-1">
                Must be a public PNG / JPG (not SVG), at least 600×600px. 1200×630 recommended.
              </p>
            </div>
          )}

          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={reviewedAdText}
              onChange={e => { setReviewedAdText(e.target.checked); if (error) setError(null) }}
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <span className="text-xs font-semibold text-gray-700">
              I have reviewed the ad text
            </span>
          </label>

          {confirmCloseOpen && (
            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 space-y-2.5">
              <p className="text-xs font-semibold text-amber-900">
                Save this campaign as a draft or discard it?
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={handleSaveDraftAndClose} disabled={closingAction}>
                  Save as draft
                </Button>
                <Button size="sm" variant="secondary" onClick={handleDiscardDraftAndClose} disabled={closingAction}>
                  Discard
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmCloseOpen(false)} disabled={closingAction}>
                  Keep editing
                </Button>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-lg text-sm text-red-700">
              <X size={14} className="shrink-0 mt-0.5" />{error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <Button variant="ghost" onClick={() => void generate(campaign.id)} disabled={loading} className="flex-1">
              {loading ? <><Loader2 size={14} className="animate-spin mr-2" />Regenerating…</> : 'Regenerate'}
            </Button>
            <Button onClick={postCampaign} disabled={posting || !reviewedAdText} className="flex-1">
              {posting
                ? <><Loader2 size={14} className="animate-spin mr-2" />Posting…</>
                : <><Rocket size={14} className="mr-2" />Post Campaign</>
              }
            </Button>
          </div>
        </div>
      )}

      {/* ── Step 3: Posted ────────────────────────────── */}
      {step === 'posted' && campaign && (
        <div className="space-y-4 text-center py-2">
          <CheckCircle2 size={48} className="text-green-500 mx-auto" />
          <div>
            <p className="text-lg font-bold text-gray-900">{campaign.campaign_name}</p>
            <p className="text-sm text-gray-500 mt-1">Campaign saved — <span className="text-amber-600 font-semibold">PAUSED</span>. Activate from Campaigns when ready to spend.</p>
          </div>

          {/* Landing page URL */}
          {campaign.slug && (
            <div className="bg-indigo-tint border border-primary/10 rounded-xl p-4 text-left">
              <div className="flex items-center gap-2 text-primary font-semibold text-sm mb-2">
                <Link2 size={14} />
                Landing page is live
              </div>
              <div className="flex items-center gap-2">
                <code className="text-xs text-primary bg-white border border-primary/10 rounded px-2 py-1 flex-1 truncate">
                  {window.location.origin}/lp/{campaign.slug}
                </code>
                <button
                  onClick={() => navigator.clipboard.writeText(`${window.location.origin}/lp/${campaign.slug}`)}
                  className="shrink-0 p-1.5 rounded text-primary hover:bg-indigo-tint"
                  title="Copy link"
                >
                  <Copy size={13} />
                </button>
                <a
                  href={`/lp/${campaign.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 p-1.5 rounded text-primary hover:bg-indigo-tint"
                >
                  <ExternalLink size={13} />
                </a>
              </div>
              <p className="text-xs text-on-surface-variant mt-1.5">Share this link — leads who fill the form appear in your Leads page.</p>
            </div>
          )}

          {/* Meta success */}
          {metaResult?.meta_campaign_id && (() => {
            const adsManagerHref =
              buildMetaAdsManagerUrl(
                metaResult.meta_account_id ?? metaIntegration?.account_id,
                metaResult.meta_campaign_id,
              ) ?? 'https://adsmanager.facebook.com/adsmanager/manage/campaigns'
            return (
              <div className="bg-indigo-tint border border-primary/10 rounded-xl p-4 text-left">
                <div className="flex items-center gap-2 text-primary font-semibold text-sm mb-2">
                  <Globe size={14} />
                  Meta campaign created
                </div>
                <p className="text-xs text-on-surface-variant">
                  Campaign ID: <code className="font-mono">{metaResult.meta_campaign_id}</code>
                </p>
                <p className="text-xs text-amber-700 mt-1">Status: <span className="font-semibold">PAUSED</span> — created in paused mode. Activate from Campaigns when ready to spend.</p>
                <a
                  href={adsManagerHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary underline mt-2"
                >
                  Open Ads Manager <ExternalLink size={11} />
                </a>
              </div>
            )
          })()}

          {/* Google Ads success */}
          {googleResult?.google_campaign_id && (
            <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-left">
              <div className="flex items-center gap-2 text-red-700 font-semibold text-sm mb-2">
                <Search size={14} />
                Google Ads campaign created
              </div>
              <p className="text-xs text-red-600">
                Campaign ID: <code className="font-mono">{googleResult.google_campaign_id}</code>
              </p>
              <p className="text-xs text-amber-700 mt-1">Status: <span className="font-semibold">PAUSED</span> — created in paused mode. Activate it from Campaigns when ready to spend.</p>
              <a
                href="https://ads.google.com/aw/campaigns"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-red-600 underline mt-2"
              >
                Open Google Ads <ExternalLink size={11} />
              </a>
            </div>
          )}

          {/* Billing setup CTA — managed mode only */}
          {googleResult?.mode === 'managed' && googleResult.billing?.required && googleResult.billing.url && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 text-left">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm mb-1.5">
                <Euro size={16} className="text-amber-600" /> Action required: Add billing to activate ads
              </div>
              <p className="text-xs text-amber-800 leading-relaxed mb-3">
                Your DigiPromix-managed Google Ads sub-account is provisioned (ID:{' '}
                <code className="font-mono bg-amber-100 px-1 rounded">{googleResult.managed_account_id}</code>).
                The campaign is sitting in PAUSED state. Add a payment method to start serving ads — usually takes 2 minutes.
              </p>
              <a
                href={googleResult.billing.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
              >
                Open Google Ads billing setup <ExternalLink size={11} />
              </a>
              <p className="text-[10px] text-amber-700 mt-2">
                Status: <span className="font-semibold uppercase">{googleResult.billing.status ?? 'pending'}</span> · Billing is paid by you directly — DigiPromix never touches your card.
              </p>
            </div>
          )}

          {/* DigiPromix-managed channels */}
          {selectedChannels.some(ch => (ch === 'meta' && launchModes.meta === 'managed') || (ch === 'google' && launchModes.google === 'managed')) && (
            <div className="bg-indigo-tint border border-secondary/20 rounded-xl p-4 text-left">
              <div className="flex items-center gap-1.5 text-violet-700 font-semibold text-sm mb-2">
                <Sparkles size={14} /> Done-for-you queue
              </div>
              <p className="text-xs text-violet-700 leading-relaxed">
                Our team will set up the managed ad account and launch your campaign on{' '}
                {selectedChannels.filter(ch => (ch === 'meta' && launchModes.meta === 'managed') || (ch === 'google' && launchModes.google === 'managed')).map(ch => ch === 'meta' ? 'Meta' : 'Google').join(' + ')} within 24 hours.
                You'll get a confirmation email once it's live.
              </p>
            </div>
          )}

          <div className="flex gap-2">
            <Button variant="ghost" onClick={handleClose} className="flex-1">Close</Button>
            <Button onClick={() => window.location.href = '/campaigns'} className="flex-1">View All Campaigns</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ── Launch Mode Chooser ──────────────────────────────────────────────────────
// Implements the "Connect or Let Us Run" hybrid UX from the MVP spec.
// Removes onboarding friction by offering a done-for-you managed option
// (DigiPromix runs the ad via MCC) alongside the standard self-connect flow.

function LaunchModeChooser({
  platform,
  connected,
  isExpired,
  mode,
  pageName,
  accountName,
  onChange,
}: {
  platform: 'Meta' | 'Google Ads'
  connected: boolean
  isExpired?: boolean
  mode: 'self' | 'managed'
  pageName?: string | null
  accountName?: string | null
  onChange: (mode: 'self' | 'managed') => void
}) {
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <div className="bg-gray-50 px-3 py-2 border-b border-gray-200">
        <p className="text-xs font-semibold text-gray-600">How should we launch on <span className="text-gray-900">{platform}</span>?</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
        {/* OPTION A — Connect your own account */}
        <button
          type="button"
          onClick={() => onChange('self')}
          className={`flex items-start gap-2.5 p-3 text-left transition-colors ${
            mode === 'self' ? 'bg-indigo-tint' : 'bg-white hover:bg-gray-50'
          }`}
        >
          <span className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
            mode === 'self' ? 'border-primary bg-primary' : 'border-gray-300'
          }`}>
            {mode === 'self' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className={`text-sm font-semibold ${mode === 'self' ? 'text-primary' : 'text-gray-800'}`}>
                Connect my account
              </p>
              {!isExpired && (
                <span className="text-[9px] font-bold uppercase tracking-wider bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                  Recommended
                </span>
              )}
              {connected && !isExpired && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full">
                  <span className="w-1 h-1 rounded-full bg-green-500" /> Connected
                </span>
              )}
              {connected && isExpired && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full">
                  <span className="w-1 h-1 rounded-full bg-red-500" /> Expired
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-500 leading-snug mt-0.5">
              {connected && !isExpired ? (
                platform === 'Meta' ? (
                  <>
                    Facebook Page: <span className="font-semibold text-gray-700">{pageName || 'None'}</span> · Ad account:{' '}
                    <span className="font-semibold text-gray-700">{accountName || 'Linked'}</span>{' '}
                    <Link to="/settings" className="text-primary underline font-medium">Change</Link>
                  </>
                ) : (
                  "Your account is linked — we'll launch directly."
                )
              ) : connected && isExpired ? (
                <>Token expired. Please <Link to="/settings" className="text-red-600 underline font-medium">reconnect in Settings</Link>.</>
              ) : (
                <>You'll need to <Link to="/settings" className="text-primary underline">connect in Settings</Link> first.</>
              )}
            </p>
          </div>
        </button>

        {/* OPTION B — Let DigiPromix run it */}
        <button
          type="button"
          onClick={() => onChange('managed')}
          className={`relative flex items-start gap-2.5 p-3 text-left transition-colors ${
            mode === 'managed' ? 'bg-secondary-container' : 'bg-white hover:bg-gray-50'
          }`}
        >
          <span className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
            mode === 'managed' ? 'border-secondary bg-secondary' : 'border-gray-300'
          }`}>
            {mode === 'managed' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles size={11} className={mode === 'managed' ? 'text-violet-600' : 'text-gray-400'} />
              <p className={`text-sm font-semibold ${mode === 'managed' ? 'text-violet-700' : 'text-gray-800'}`}>
                Let DigiPromix run it
              </p>
            </div>
            <p className="text-[11px] text-gray-500 leading-snug mt-0.5 flex items-center gap-1">
              <Shield size={9} className="text-violet-400 shrink-0" />
              No ad account needed — we'll launch within 24h
            </p>
          </div>
        </button>
      </div>
    </div>
  )
}
