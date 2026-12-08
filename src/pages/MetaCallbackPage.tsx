/**
 * Handles the OAuth redirect from Facebook:
 * /auth/meta/callback?code=...&state=...
 *
 * Exchanges the code for a token, presents business portfolio + ad account/page selection,
 * then saves and redirects to Settings.
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, CheckCircle2, AlertTriangle, ChevronDown } from 'lucide-react'
import { invokeFunction } from '../lib/supabase'
import { Button } from '../components/ui/Button'

interface MetaAccount  { id: string; name: string; account_status?: number; currency?: string }
interface MetaPage     { id: string; name: string; picture?: { data?: { url?: string } } }
interface MetaBusiness { id: string; name: string; accounts: MetaAccount[]; pages: MetaPage[] }

type Step = 'exchanging' | 'selecting' | 'saving' | 'done' | 'error'

const DIRECT_BUSINESS_ID = '__direct__'

export function MetaCallbackPage() {
  const navigate  = useNavigate()
  const [step, setStep]       = useState<Step>('exchanging')
  const [error, setError]     = useState<string | null>(null)
  const [token, setToken]     = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [metaUserId, setMetaUserId] = useState<string | null>(null)
  const [businesses, setBusinesses] = useState<MetaBusiness[]>([])
  const [directAccounts, setDirectAccounts] = useState<MetaAccount[]>([])
  const [directPages, setDirectPages]       = useState<MetaPage[]>([])
  const [selectedBizId, setSelectedBizId]   = useState<string>(DIRECT_BUSINESS_ID)
  const [selectedAcc, setSelectedAcc]       = useState<MetaAccount | null>(null)
  const [selectedPage, setSelectedPage]     = useState<MetaPage | null>(null)
  const [loadingAssets, setLoadingAssets]   = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code       = params.get('code')
    const stateParam = params.get('state')
    const errParam   = params.get('error_description')

    if (errParam) { setError(errParam); setStep('error'); return }
    if (!code)    { setError('No authorization code received from Meta.'); setStep('error'); return }

    // CSRF protection — verify state matches what we stored before redirect
    const savedState = sessionStorage.getItem('meta_oauth_state')
    sessionStorage.removeItem('meta_oauth_state')
    if (savedState && stateParam !== savedState) {
      setError('Invalid state parameter. Please try connecting again.')
      setStep('error')
      return
    }

    const redirectUri = `${window.location.origin}/auth/meta/callback`

    invokeFunction<{
      access_token: string
      expires_at: string
      meta_user_id?: string | null
      businesses?: MetaBusiness[]
      accounts: MetaAccount[]
      pages: MetaPage[]
    }>(
      'meta-oauth',
      { action: 'exchange', code, redirect_uri: redirectUri }
    ).then(({ data, error: fnErr }) => {
      if (fnErr || !data) {
        setError((fnErr as Error)?.message ?? 'Token exchange failed')
        setStep('error')
        return
      }
      const bizList = data.businesses ?? []
      setToken(data.access_token)
      setExpiresAt(data.expires_at)
      setMetaUserId(data.meta_user_id ?? null)
      setBusinesses(bizList)
      setDirectAccounts(data.accounts ?? [])
      setDirectPages(data.pages ?? [])

      if (bizList.length > 0) {
        const preferred =
          bizList.find((b) => b.pages.length > 0 && b.accounts.length > 0) ??
          bizList.find((b) => b.pages.length > 0 || b.accounts.length > 0) ??
          bizList[0]
        setSelectedBizId(preferred.id)
      } else {
        setSelectedBizId(DIRECT_BUSINESS_ID)
      }
      setStep('selecting')
    })
  }, [])

  const selectedBiz = useMemo(
    () => businesses.find((b) => b.id === selectedBizId) ?? null,
    [businesses, selectedBizId],
  )

  // When a business portfolio is picked, load ONLY its owned + client ad accounts
  // and Pages instead of mixing personal assets; "No business portfolio (personal assets)"
  // keeps /me/adaccounts + /me/accounts behaviour.
  const visibleAccounts = useMemo(() => {
    if (selectedBiz) return selectedBiz.accounts
    return directAccounts
  }, [selectedBiz, directAccounts])

  const visiblePages = useMemo(() => {
    if (selectedBiz) return selectedBiz.pages
    return directPages
  }, [selectedBiz, directPages])

  // Keep selections valid & auto-select when only one option exists
  useEffect(() => {
    if (visibleAccounts.length === 1) {
      setSelectedAcc(visibleAccounts[0])
    } else if (selectedAcc && !visibleAccounts.some((a) => a.id === selectedAcc.id)) {
      setSelectedAcc(null)
    }
  }, [visibleAccounts, selectedAcc])

  useEffect(() => {
    if (visiblePages.length === 1) {
      setSelectedPage(visiblePages[0])
    } else if (selectedPage && !visiblePages.some((p) => p.id === selectedPage.id)) {
      setSelectedPage(null)
    }
  }, [visiblePages, selectedPage])

  const handleBusinessChange = async (bizId: string) => {
    setSelectedBizId(bizId)
    setSelectedAcc(null)
    setSelectedPage(null)
    if (bizId === DIRECT_BUSINESS_ID || !token) return

    setLoadingAssets(true)
    try {
      const { data } = await invokeFunction<{ accounts?: MetaAccount[]; pages?: MetaPage[] }>(
        'meta-oauth',
        { action: 'business_assets', access_token: token, business_id: bizId },
      )
      if (data) {
        setBusinesses(prev =>
          prev.map(b =>
            b.id === bizId
              ? { ...b, accounts: data.accounts ?? b.accounts, pages: data.pages ?? b.pages }
              : b,
          ),
        )
      }
    } finally {
      setLoadingAssets(false)
    }
  }

  const save = async () => {
    if (!selectedAcc) return
    setStep('saving')
    const { error: fnErr } = await invokeFunction('meta-oauth', {
      action:        'save',
      access_token:  token,
      expires_at:    expiresAt,
      meta_user_id:  metaUserId,
      business_id:   selectedBiz?.id ?? null,
      business_name: selectedBiz?.name ?? null,
      account_id:    selectedAcc.id,
      account_name:  selectedAcc.name,
      page_id:       selectedPage?.id ?? null,
      page_name:     selectedPage?.name ?? null,
    })
    if (fnErr) { setError((fnErr as Error).message); setStep('error'); return }
    setStep('done')
    setTimeout(() => navigate('/settings'), 1500)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">

        {/* Exchanging */}
        {step === 'exchanging' && (
          <div className="text-center space-y-3">
            <Loader2 size={40} className="text-blue-500 animate-spin mx-auto" />
            <p className="text-gray-700 font-medium">Connecting your Meta account…</p>
          </div>
        )}

        {/* Select business portfolio + account + page */}
        {step === 'selecting' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Connect Meta Account</h2>
              <p className="text-sm text-gray-500 mt-1">
                Select your business portfolio, ad account and Facebook Page to use for campaigns.
              </p>
              <p className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 mt-2.5">
                We need access to your business portfolio to find the Pages and ad accounts that belong to it.
              </p>
            </div>

            {/* Business portfolio selector — always shown as first dropdown */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Business portfolio
              </label>
              <div className="relative">
                <select
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2.5 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={selectedBizId}
                  onChange={e => handleBusinessChange(e.target.value)}
                >
                  {businesses.map(b => (
                    <option key={b.id} value={b.id}>{b.name} ({b.id})</option>
                  ))}
                  <option value={DIRECT_BUSINESS_ID}>No business portfolio (personal assets)</option>
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
              {businesses.length === 0 && (
                <p className="text-xs text-gray-500 mt-1">
                  No business portfolios returned by Meta — using your personal assets.
                </p>
              )}
              {loadingAssets && (
                <p className="text-xs text-blue-600 mt-1 flex items-center gap-1.5">
                  <Loader2 size={12} className="animate-spin" /> Loading ad accounts and Pages for this business…
                </p>
              )}
            </div>

            {/* Ad account selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ad Account</label>
              <div className="relative">
                <select
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2.5 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={selectedAcc?.id ?? ''}
                  onChange={e => setSelectedAcc(visibleAccounts.find(a => a.id === e.target.value) ?? null)}
                >
                  <option value="">— Select ad account —</option>
                  {visibleAccounts.map(a => (
                    <option key={a.id} value={a.id}>{a.name} ({a.id})</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {/* Page selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Facebook Page <span className="text-gray-400 font-normal">(required for ads)</span>
              </label>
              <div className="relative">
                <select
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2.5 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={selectedPage?.id ?? ''}
                  onChange={e => setSelectedPage(visiblePages.find(p => p.id === e.target.value) ?? null)}
                >
                  <option value="">— Select page —</option>
                  {visiblePages.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.id})</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
              {visiblePages.length === 0 && (
                <p className="text-xs text-yellow-600 mt-1">
                  No pages found. You can still connect but won&apos;t be able to run ads until a page is linked.
                </p>
              )}
            </div>

            <Button onClick={save} disabled={!selectedAcc} className="w-full">
              Connect Account
            </Button>
          </div>
        )}

        {/* Saving */}
        {step === 'saving' && (
          <div className="text-center space-y-3">
            <Loader2 size={40} className="text-blue-500 animate-spin mx-auto" />
            <p className="text-gray-700 font-medium">Saving your account…</p>
          </div>
        )}

        {/* Done */}
        {step === 'done' && (
          <div className="text-center space-y-3">
            <CheckCircle2 size={40} className="text-green-500 mx-auto" />
            <p className="text-gray-800 font-semibold">Meta account connected!</p>
            <p className="text-sm text-gray-500">Redirecting to Settings…</p>
          </div>
        )}

        {/* Error */}
        {step === 'error' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 text-red-700">
              <AlertTriangle size={20} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Connection failed</p>
                <p className="text-sm mt-0.5">{error}</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/settings')} className="w-full">
              Back to Settings
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
