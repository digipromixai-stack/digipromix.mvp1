import { useState, useEffect } from 'react'
import { MetaIntegration } from '../components/settings/MetaIntegration'
import { GoogleAdsIntegration } from '../components/settings/GoogleAdsIntegration'
import { useLiveIntegrationCheck } from '../hooks/useAdIntegrations'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, invokeFunction } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/Toast'
import { Card, CardHeader, CardContent } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { PageSpinner } from '../components/ui/Spinner'
import { Link } from 'react-router-dom'
import { Download, ExternalLink } from 'lucide-react'
import type { Profile, AlertPreferences, ChangeType } from '../types/database.types'

const profileSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters'),
  business_name: z.string().optional().or(z.literal('')),
  website_url: z.string().optional().or(z.literal('')),
  industry: z.string().optional().or(z.literal('')),
  city: z.string().optional().or(z.literal('')),
  main_offer: z.string().optional().or(z.literal('')),
  selling_point: z.string().optional().or(z.literal('')),
  default_landing_page_url: z.string().optional().or(z.literal('')),
  advertiser_impressum_url: z.string().optional().or(z.literal('')),
  advertiser_privacy_url: z.string().optional().or(z.literal('')),
  value_per_lead: z.number().min(1, 'Value must be at least 1 €').optional(),
})
type ProfileFormData = z.infer<typeof profileSchema>

const ALERT_TYPES: { value: ChangeType; label: string }[] = [
  { value: 'promotion', label: 'Promotions' },
  { value: 'price_change', label: 'Price Changes' },
  { value: 'new_landing_page', label: 'New Landing Pages' },
  { value: 'new_blog_post', label: 'New Blog Posts' },
  { value: 'banner_change', label: 'Banner Changes' },
  { value: 'content_change', label: 'Content Changes' },
]

export function SettingsPage() {
  useLiveIntegrationCheck()
  const { user, businessId, role } = useAuth()
  const { toast } = useToast()
  const qc = useQueryClient()
  const isOwner = role === 'owner' && (!businessId || businessId === user?.id)
  const [exportResult, setExportResult] = useState<{ download_url: string; expires_at: string } | null>(null)
  const [exporting, setExporting] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const hasEmailProvider =
    user?.app_metadata?.provider === 'email' ||
    (Array.isArray(user?.app_metadata?.providers) && user.app_metadata.providers.includes('email')) ||
    (user?.identities?.some((i) => i.provider === 'email') ?? false)

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError('')
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return
    }
    setChangingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) {
        setPasswordError(error.message)
      } else {
        setNewPassword('')
        setConfirmPassword('')
        toast('Password updated', 'success')
      }
    } finally {
      setChangingPassword(false)
    }
  }

  const handleExportAllData = async () => {
    setExporting(true)
    try {
      const { data, error } = await invokeFunction<{
        download_url: string
        expires_at: string
      }>('export-workspace-data', {})
      if (error) throw error
      if (!data?.download_url) throw new Error('Export failed to return a download link')
      setExportResult(data)
      toast('Workspace export ready — link valid for 24 hours', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error')
    } finally {
      setExporting(false)
    }
  }

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('*').eq('id', user!.id).single()
      return data as Profile | null
    },
    enabled: !!user,
  })

  const { data: prefs } = useQuery({
    queryKey: ['alert_preferences', businessId],
    queryFn: async () => {
      const { data } = await supabase.from('alert_preferences').select('*').eq('user_id', businessId!).single()
      return data as AlertPreferences | null
    },
    enabled: !!businessId,
  })

  const [selectedAlerts, setSelectedAlerts] = useState<ChangeType[]>([])
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [webhookUrl, setWebhookUrl] = useState('')
  const [webhookEnabled, setWebhookEnabled] = useState(false)
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const [whatsappAlerts, setWhatsappAlerts] = useState(false)

  useEffect(() => {
    if (prefs) {
      setSelectedAlerts(prefs.alert_on ?? [])
      setEmailAlerts(prefs.email_alerts)
      setWebhookUrl(prefs.webhook_url ?? '')
      setWebhookEnabled(prefs.webhook_enabled ?? false)
      setWhatsappNumber(prefs.whatsapp_number ?? '')
      setWhatsappAlerts(prefs.whatsapp_alerts ?? false)
    } else {
      setSelectedAlerts(['promotion', 'price_change', 'new_landing_page'])
    }
  }, [prefs])

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
  })

  useEffect(() => {
    if (profile) reset({
      full_name: profile.full_name ?? '',
      business_name: profile.business_name ?? '',
      website_url: profile.website_url ?? '',
      industry: profile.industry ?? '',
      city: profile.city ?? '',
      main_offer: profile.main_offer ?? '',
      selling_point: profile.selling_point ?? '',
      default_landing_page_url: profile.default_landing_page_url ?? '',
      advertiser_impressum_url: profile.advertiser_impressum_url ?? '',
      advertiser_privacy_url: profile.advertiser_privacy_url ?? '',
      value_per_lead: profile.value_per_lead ?? 80,
    })
  }, [profile, reset])

  const updateProfile = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      const payload: Record<string, unknown> = {
        full_name: data.full_name,
        business_name: data.business_name || null,
        website_url: data.website_url || null,
        industry: data.industry || null,
        city: data.city || null,
        main_offer: data.main_offer || null,
        selling_point: data.selling_point || null,
        default_landing_page_url: data.default_landing_page_url || null,
        advertiser_impressum_url: data.advertiser_impressum_url || null,
        advertiser_privacy_url: data.advertiser_privacy_url || null,
        value_per_lead: data.value_per_lead ?? 80,
      }
      const { error } = await supabase.from('profiles').update(payload).eq('id', user!.id)
      if (error && (error.message?.includes('advertiser_impressum_url') || error.message?.includes('advertiser_privacy_url'))) {
        delete payload.advertiser_impressum_url
        delete payload.advertiser_privacy_url
        const retry = await supabase.from('profiles').update(payload).eq('id', user!.id)
        if (retry.error) throw retry.error
        return
      }
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] })
      toast('Business profile updated', 'success')
    },
  })

  const updatePrefs = useMutation({
    mutationFn: async () => {
      const payload = {
        email_alerts: emailAlerts,
        dashboard_alerts: true,
        alert_on: selectedAlerts,
        webhook_url: webhookUrl.trim() || null,
        webhook_enabled: webhookEnabled && !!webhookUrl.trim(),
        whatsapp_number: whatsappNumber.trim() || null,
        whatsapp_alerts: whatsappAlerts && !!whatsappNumber.trim(),
      }
      if (prefs) {
        const { error } = await supabase.from('alert_preferences').update(payload).eq('user_id', businessId!)
        if (error) throw error
      } else {
        const { error } = await supabase.from('alert_preferences').insert({ user_id: businessId!, ...payload })
        if (error) throw error
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alert_preferences'] })
      toast('Alert preferences saved', 'success')
    },
  })

  function toggleAlertType(type: ChangeType) {
    setSelectedAlerts((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    )
  }

  if (isLoading) return <PageSpinner />

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Settings</h1>

      {/* ── Integrations ─────────────────────────── */}
      <div>
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Integrations</h2>
        <div className="space-y-4">
          <MetaIntegration />
          <GoogleAdsIntegration />
        </div>
      </div>

      <Card>
        <CardHeader>
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Business Profile</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Used by the AI engine to generate branded counter-campaigns and accurate revenue projections.
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => updateProfile.mutate(d))} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Your name"
                id="full_name"
                error={errors.full_name?.message}
                {...register('full_name')}
              />
              <Input label="Email" id="email" value={user?.email ?? ''} disabled />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Business / Brand name"
                id="business_name"
                placeholder="e.g. Berliner Immobilien GmbH"
                error={errors.business_name?.message}
                {...register('business_name')}
              />
              <Input
                label="Website URL"
                id="website_url"
                placeholder="https://your-company.de"
                error={errors.website_url?.message}
                {...register('website_url')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Industry"
                id="industry"
                placeholder="e.g. IT Consulting, E-Commerce, Healthcare"
                error={errors.industry?.message}
                {...register('industry')}
              />
              <Input
                label="City / Location"
                id="city"
                placeholder="e.g. Berlin, Germany"
                error={errors.city?.message}
                {...register('city')}
              />
            </div>

            <Input
              label="Main offer"
              id="main_offer"
              placeholder="e.g. Free 30-minute initial consultation"
              error={errors.main_offer?.message}
              {...register('main_offer')}
            />

            <Input
              label="Core selling point (one sentence)"
              id="selling_point"
              placeholder="e.g. Transparent fixed-price delivery from certified local experts."
              error={errors.selling_point?.message}
              {...register('selling_point')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Default landing page URL"
                id="default_landing_page_url"
                placeholder="https://your-company.de/angebot"
                error={errors.default_landing_page_url?.message}
                {...register('default_landing_page_url')}
              />
              <Input
                label="Value per lead / customer (€)"
                id="value_per_lead"
                type="number"
                min={1}
                step={1}
                placeholder="80"
                error={errors.value_per_lead?.message}
                {...register('value_per_lead', { valueAsNumber: true })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Impressum URL (for landing pages)"
                id="advertiser_impressum_url"
                placeholder="https://your-company.de/impressum"
                error={errors.advertiser_impressum_url?.message}
                {...register('advertiser_impressum_url')}
              />
              <Input
                label="Privacy Policy URL (for landing pages)"
                id="advertiser_privacy_url"
                placeholder="https://your-company.de/privacy"
                error={errors.advertiser_privacy_url?.message}
                {...register('advertiser_privacy_url')}
              />
            </div>

            <Button type="submit" loading={isSubmitting || updateProfile.isPending}>Save business profile</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><h2 className="text-sm font-semibold text-gray-900">Alert Preferences</h2></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="rounded border-gray-300"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
              />
              <span className="text-sm text-gray-700">Receive email alerts</span>
            </label>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Notify me about:</p>
            <div className="space-y-2">
              {ALERT_TYPES.map(({ value, label }) => (
                <label key={value} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="rounded border-gray-300"
                    checked={selectedAlerts.includes(value)}
                    onChange={() => toggleAlertType(value)}
                  />
                  <span className="text-sm text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>
          <Button onClick={() => updatePrefs.mutate()} loading={updatePrefs.isPending}>
            Save preferences
          </Button>
        </CardContent>
      </Card>

      {/* WhatsApp Lead Alerts card hidden while WhatsApp integration is postponed */}

      {/* ── Google Ads Conversion Tracking ───────────────────────────────────── */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-900">Google Ads Conversion Tracking</h2>
          <p className="text-xs text-gray-400 mt-0.5">Optional setup to track landing page form submissions in Google Ads</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-xs font-semibold text-amber-800 mb-1">Why this helps</p>
            <p className="text-xs text-amber-700">Campaigns default to <strong>Maximize Clicks</strong> bidding. Configuring a Google Ads conversion action lets Google Ads measure submitted leads directly.</p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-700">Setup steps:</p>
            {[
              { step: '1', text: 'Go to Google Ads → Tools → Conversions → + New conversion action → Website.' },
              { step: '2', text: 'Choose "Submit lead form" as the conversion event and note the Conversion ID and Label.' },
              { step: '3', text: 'Enable Google Ads measurement consent on your campaign landing page or contact support for assistance.' },
            ].map(({ step, text }) => (
              <div key={step} className="flex gap-2.5 text-xs text-gray-600">
                <span className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center text-[10px] font-bold shrink-0">{step}</span>
                <p className="mt-0.5">{text}</p>
              </div>
            ))}
          </div>
          <a
            href="https://ads.google.com/aw/conversions"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
          >
            Open Google Ads Conversions →
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-900">Webhook Notifications</h2>
          <p className="text-xs text-gray-400 mt-0.5">Send change alerts to Slack, Discord, Zapier, or any HTTP endpoint</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Webhook URL"
            id="webhook_url"
            type="url"
            placeholder="https://hooks.slack.com/services/..."
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="rounded border-gray-300"
              checked={webhookEnabled}
              onChange={(e) => setWebhookEnabled(e.target.checked)}
              disabled={!webhookUrl.trim()}
            />
            <span className="text-sm text-gray-700">Enable webhook notifications</span>
          </label>
          <div className="text-xs text-gray-400 bg-gray-50 rounded-lg p-3 space-y-1">
            <p className="font-medium text-gray-600">Payload format (JSON POST):</p>
            <pre className="font-mono text-gray-500 whitespace-pre-wrap">{`{ "change_type": "promotion", "severity": "high",\n  "title": "...", "description": "...",\n  "competitor": "Stripe", "url": "stripe.com/pricing",\n  "detected_at": "2026-12-17T10:30:00Z" }`}</pre>
          </div>
          <Button onClick={() => updatePrefs.mutate()} loading={updatePrefs.isPending}>
            Save webhook
          </Button>
        </CardContent>
      </Card>

      {isOwner && (
        <Card id="data-privacy">
          <CardHeader>
            <h2 className="text-sm font-semibold text-gray-900">Data &amp; privacy</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Download a full machine-readable copy (CSV &amp; JSON) of your workspace data
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-gray-600 leading-relaxed">
              The file includes leads (personal data). The download link is valid for 24 hours. Exports exclude
              connected platform tokens, passwords, and internal keys, and expire from storage after 7 days (up to
              1 export per hour). See our{' '}
              <Link to="/docs/data-export" className="text-primary hover:underline font-medium">
                export format documentation
              </Link>
              .
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => void handleExportAllData()} loading={exporting}>
                <Download size={14} className="mr-1.5" />
                Export all data
              </Button>
              {exportResult && (
                <a
                  href={exportResult.download_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <ExternalLink size={12} />
                  Download ZIP (expires {new Date(exportResult.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })})
                </a>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {hasEmailProvider && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-gray-900">Change Password</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Update the password for your email sign-in ({user?.email})
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="New password"
                  id="new_password"
                  type="password"
                  placeholder="At least 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Input
                  label="Confirm new password"
                  id="confirm_new_password"
                  type="password"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
              <Button type="submit" loading={changingPassword}>Update password</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
