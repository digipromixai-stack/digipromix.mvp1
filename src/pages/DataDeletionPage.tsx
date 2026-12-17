import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Trash2, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { openCookieSettings } from '../components/ui/CookieConsent'

interface DeletionStatus {
  confirmation_code: string
  status: string
  requested_at?: string
  completed_at?: string | null
}

export function DataDeletionPage() {
  const [searchParams] = useSearchParams()
  const code = searchParams.get('code')?.trim() ?? ''
  const [statusData, setStatusData] = useState<DeletionStatus | null>(null)
  const [statusError, setStatusError] = useState(false)

  useEffect(() => {
    if (!code) return
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
    if (!supabaseUrl) return

    fetch(`${supabaseUrl}/functions/v1/meta-data-deletion?code=${encodeURIComponent(code)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('not_found'))))
      .then((data: DeletionStatus) => setStatusData(data))
      .catch(() => setStatusError(true))
  }, [code])

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-100 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-gray-700 hover:text-gray-900">
            <ArrowLeft size={16} />
            <span className="text-sm font-medium">Back to home</span>
          </Link>
          <Link to="/">
            <img src="/digipromix-logo.png" alt="DigiPromix AI" className="h-8 w-auto object-contain" />
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        {/* Title */}
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 rounded-full bg-red-50 border border-red-100">
            <Trash2 size={13} className="text-red-600" />
            <span className="text-xs font-semibold text-red-700">Data Deletion</span>
          </div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">
            Delete your DigiPromix data
          </h1>
          <p className="text-sm text-gray-500">Last updated: 4 December 2026</p>
        </div>

        {/* Meta Callback Confirmation Code Banner */}
        {code && (
          <div className="mb-8 p-5 rounded-2xl border border-green-200 bg-green-50 flex items-start gap-3">
            <CheckCircle2 size={20} className="text-green-600 shrink-0 mt-0.5" />
            <div className="text-sm text-green-900 space-y-1">
              <p className="font-semibold">Meta Data Deletion Request Recorded</p>
              <p>
                Confirmation code:{' '}
                <code className="px-2 py-0.5 rounded bg-white border border-green-200 font-mono text-xs">
                  {code}
                </code>
              </p>
              {statusData && (
                <p className="text-xs text-green-800">
                  Status: <span className="font-semibold uppercase">{statusData.status}</span>
                  {statusData.completed_at
                    ? ` · Completed on ${new Date(statusData.completed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </p>
              )}
              {statusError && (
                <p className="text-xs text-green-800">
                  If you need further confirmation regarding this request, email{' '}
                  <a href="mailto:info@glycoit.com" className="underline font-medium">
                    info@glycoit.com
                  </a>{' '}
                  with the confirmation code above.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed space-y-6">
          <p className="text-base">
            DigiPromix AI is operated by <strong>Glyco IT UG (haftungsbeschränkt)</strong>, Kolonnenstraße 8,
            10827 Berlin, Germany.
          </p>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">
              1. Disconnect Facebook and delete your Meta data
            </h2>
            <ol className="list-decimal pl-6 space-y-1.5 mt-2">
              <li>Sign in to DigiPromix and open <strong>Settings &gt; Integrations &gt; Meta Ads</strong>.</li>
              <li>Click <strong>&quot;Disconnect Facebook&quot;</strong>.</li>
            </ol>
            <p className="mt-3">
              DigiPromix ends its access to your Meta account straight away and deletes the data it stored from
              Meta, such as the access token, your business portfolios, Pages and ad accounts, and your
              campaign results.
            </p>
            <p className="mt-2">
              Campaigns already published stay in your own Meta ad account. You can delete them in Meta Ads
              Manager.
            </p>

            <h3 className="text-base font-semibold text-gray-900 mt-5 mb-2">
              Removing DigiPromix in Facebook
            </h3>
            <p>
              You can also remove DigiPromix in Facebook under{' '}
              <strong>Settings &amp; privacy &gt; Settings &gt; Business integrations &gt; DigiPromix AI &gt; Remove</strong>.
              This ends our access straight away. To also delete the data we already stored, click{' '}
              <strong>&quot;Disconnect Facebook&quot;</strong> in DigiPromix, or email us as described below.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">
              2. Delete your whole DigiPromix account
            </h2>
            <p>
              Email{' '}
              <a href="mailto:info@glycoit.com?subject=Delete%20my%20data" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>{' '}
              from the email address of your DigiPromix account, with the subject{' '}
              <strong>&quot;Delete my data&quot;</strong>. We delete your account and all associated data,
              including campaigns, integrations, leads and monitoring history, without undue delay and at the
              latest within one month, and confirm by email. If we need to confirm your identity first, we will
              contact you.
            </p>

            <h3 className="text-base font-semibold text-gray-900 mt-5 mb-2">What we keep</h3>
            <p>
              We keep only data that the law requires us to keep, such as invoices, and only for the legal
              retention period. We currently keep no automated database backups.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">Questions</h2>
            <p>
              Email{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
              . More details are in our privacy policy:{' '}
              <Link to="/privacy" className="text-blue-600 hover:underline">
                https://www.digipromix.com/privacy
              </Link>
            </p>
          </section>
        </div>

        <div className="mt-12 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-center gap-6">
          <Link to="/privacy" className="text-sm text-blue-600 hover:underline">
            View Privacy Policy →
          </Link>
          <Link to="/terms" className="text-sm text-blue-600 hover:underline">
            View Terms of Service →
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 mt-16">
        <div className="max-w-3xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-gray-400">
            © {new Date().getFullYear()} Glyco IT UG (haftungsbeschränkt). All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <Link to="/privacy" className="hover:text-gray-700">Privacy</Link>
            <Link to="/data-deletion" className="hover:text-gray-700">Data Deletion</Link>
            <Link to="/terms" className="hover:text-gray-700">Terms</Link>
            <Link to="/dpa" className="hover:text-gray-700">DPA</Link>
            <Link to="/impressum" className="hover:text-gray-700">Impressum</Link>
            <Link to="/docs" className="hover:text-gray-700">Docs</Link>
            <button type="button" onClick={openCookieSettings} className="hover:text-gray-700">Cookie Settings</button>
          </div>
        </div>
      </footer>
    </div>
  )
}
