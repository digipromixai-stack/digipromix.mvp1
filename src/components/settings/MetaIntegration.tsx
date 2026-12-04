import { useState } from 'react'
import { Globe, CheckCircle2, AlertTriangle, Loader2, ExternalLink, Unlink } from 'lucide-react'
import { Card, CardHeader, CardContent } from '../ui/Card'
import { Button } from '../ui/Button'
import { invokeFunction } from '../../lib/supabase'
import { useMetaIntegration, useInvalidateIntegrations } from '../../hooks/useAdIntegrations'
import { useToast } from '../ui/Toast'

// Full Meta scope set for the Connect flow.
//   - public_profile / email: Standard Access (no review needed)
//   - ads_management / ads_read: required for launching + reading Meta campaigns
//   - pages_show_list: required by GET /me/accounts (the Page picker) and
//     supplies the page_id used in the ad creative's object_story_spec
//
// pages_read_engagement and business_management are deliberately NOT requested:
// no endpoint in the app reads Page engagement data or calls a Business Manager
// API (grep the repo — there isn't one). Both were rejected in App Review for
// describing app behavior that doesn't exist in the codebase. Only request a
// scope once a real feature in the code needs it.
//
// IMPORTANT: For Live-mode users, the advanced scopes require Meta App Review
// approval. Until approved, OAuth in Live mode shows a misleading "URL domain
// not in App Domains" error. Two ways to test today:
//   (a) Switch the app to Development mode → admins/testers can use any scope
//   (b) Submit for App Review and wait 1–6 weeks
//
// See: https://developers.facebook.com/docs/permissions/reference
const META_SCOPES = [
  'public_profile',
  'email',
  'ads_management',
  'ads_read',
  'pages_show_list',
].join(',')

export function MetaIntegration() {
  const { metaIntegration, isExpired, isLoading } = useMetaIntegration()
  const invalidate = useInvalidateIntegrations()
  const { toast } = useToast()
  const [disconnecting, setDisconnecting] = useState(false)

  // Meta App ID is public (visible in every OAuth URL Facebook shows the user).
  // We default to the production DigiPromix app — override via VITE_META_APP_ID
  // in .env / Vercel for staging or local-dev apps.
  const DEFAULT_META_APP_ID = '1502467894875434'
  const appId = (import.meta.env.VITE_META_APP_ID as string | undefined) || DEFAULT_META_APP_ID

  const connect = () => {
    if (!appId) {
      toast('Meta App ID is not configured', 'error')
      return
    }
    const state = crypto.randomUUID()
    sessionStorage.setItem('meta_oauth_state', state)
    const redirectUri = encodeURIComponent(`${window.location.origin}/auth/meta/callback`)
    const url = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${appId}&redirect_uri=${redirectUri}&scope=${META_SCOPES}&response_type=code&state=${encodeURIComponent(state)}`
    window.location.href = url
  }

  const disconnect = async () => {
    setDisconnecting(true)
    const { error } = await invokeFunction('meta-oauth', { action: 'disconnect' })
    setDisconnecting(false)
    if (error) { toast('Disconnect failed', 'error'); return }
    invalidate()
    toast('Meta account disconnected', 'success')
  }

  const tokenExpiry = metaIntegration?.token_expires_at
    ? new Date(metaIntegration.token_expires_at)
    : null
  const isExpiringSoon = !isExpired && tokenExpiry && tokenExpiry.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000

  if (isLoading) return null

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
            <Globe size={14} className="text-white" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Meta Ads</h2>
            <p className="text-xs text-gray-400">Facebook &amp; Instagram ads from DigiPromix</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {metaIntegration ? (
          <>
            {isExpired ? (
              /* Expired state */
              <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl">
                <AlertTriangle size={16} className="text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-red-800">Expired — reconnect</p>
                  <p className="text-xs text-red-700 mt-0.5 truncate">
                    Ad account: <span className="font-mono">{metaIntegration.account_name ?? metaIntegration.account_id}</span>
                  </p>
                  <p className="text-xs text-red-600 mt-1">
                    Meta access token has expired. Please reconnect your account to resume launching ads.
                  </p>
                </div>
              </div>
            ) : (
              /* Connected state */
              <div className="flex items-start gap-3 p-3 bg-green-50 border border-green-100 rounded-xl">
                <CheckCircle2 size={16} className="text-green-500 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-green-800">Connected</p>
                  <p className="text-xs text-green-700 mt-0.5 truncate">
                    Ad account: <span className="font-mono">{metaIntegration.account_name ?? metaIntegration.account_id}</span>
                  </p>
                  {metaIntegration.page_name && (
                    <p className="text-xs text-green-700 truncate">
                      Page: {metaIntegration.page_name}
                    </p>
                  )}
                  {tokenExpiry && (
                    <p className={`text-xs mt-1 ${isExpiringSoon ? 'text-yellow-700' : 'text-green-600'}`}>
                      Token expires {tokenExpiry.toLocaleDateString('de-DE')}
                      {isExpiringSoon && ' — reconnect soon'}
                    </p>
                  )}
                </div>
              </div>
            )}

            {isExpiringSoon && (
              <div className="flex items-center gap-2 p-2.5 bg-yellow-50 border border-yellow-100 rounded-lg text-xs text-yellow-700">
                <AlertTriangle size={13} className="shrink-0" />
                Token expiring soon. Reconnect to continue running ads.
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant={isExpired ? 'danger' : 'secondary'}
                size="sm"
                onClick={connect}
                className={isExpired ? 'flex-1 bg-red-600 hover:bg-red-700 text-white' : 'flex-1'}
              >
                {isExpired ? 'Reconnect account' : 'Reconnect / Switch account'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={disconnect}
                disabled={disconnecting}
                className="text-red-500 hover:text-red-600 hover:bg-red-50"
              >
                {disconnecting
                  ? <Loader2 size={13} className="animate-spin" />
                  : <><Unlink size={13} className="mr-1" />Disconnect Facebook</>
                }
              </Button>
            </div>
          </>
        ) : (
          <>
            {/* Not connected state */}
            <p className="text-sm text-gray-600">
              Connect your Meta Business account to launch campaigns directly to Facebook and Instagram ads from DigiPromix.
            </p>

            <ul className="space-y-1.5 text-xs text-gray-500">
              {['Create campaigns from AI-generated content', 'Target high-intent audiences automatically', 'All campaigns start paused — you control activation'].map(f => (
                <li key={f} className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-blue-400 shrink-0" />
                  {f}
                </li>
              ))}
            </ul>

            {/* Setup warning hidden now that we have a hard-coded production fallback.
                The Vercel env var override is documented in .env.example for staging / dev. */}

            <Button onClick={connect} disabled={!appId} className="w-full">
              <Globe size={14} className="mr-2" />
              Connect Meta Account
            </Button>

            <a
              href="https://developers.facebook.com/apps"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-xs text-blue-500 hover:underline"
            >
              <ExternalLink size={11} />
              Create a Facebook App to get your App ID
            </a>
          </>
        )}
      </CardContent>
    </Card>
  )
}
