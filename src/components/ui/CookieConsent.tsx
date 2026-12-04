/**
 * GDPR Cookie Consent Banner
 * Shows once on first visit. Stores preference in localStorage.
 */
import { useState, useEffect } from 'react'
import { Cookie, X } from 'lucide-react'

const STORAGE_KEY = 'digipromix_cookie_consent'
const OPEN_SETTINGS_EVENT = 'digipromix:open-cookie-settings'

export function CookieConsent() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    const timer = !saved ? setTimeout(() => setVisible(true), 1200) : null
    const onOpen = () => setVisible(true)
    window.addEventListener(OPEN_SETTINGS_EVENT, onOpen)
    return () => {
      if (timer) clearTimeout(timer)
      window.removeEventListener(OPEN_SETTINGS_EVENT, onOpen)
    }
  }, [])

  if (!visible) return null

  // adTracking listens for this event to load or revoke ad tags
  const choose = (value: 'accepted' | 'declined') => {
    localStorage.setItem(STORAGE_KEY, value)
    window.dispatchEvent(new Event('digipromix:consent'))
    setVisible(false)
  }
  const accept  = () => choose('accepted')
  const decline = () => choose('declined')

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie consent"
      className="fixed bottom-0 left-0 right-0 z-50 p-3 sm:p-4 pointer-events-none"
    >
      <div className="max-w-4xl mx-auto bg-surface-card text-on-surface rounded-2xl shadow-soft-lg px-4 py-3 sm:px-5 sm:py-4 flex items-center gap-3 sm:gap-4 flex-wrap pointer-events-auto border border-border-subtle">
        <Cookie size={18} className="text-primary shrink-0" />
        <p className="flex-1 text-sm text-on-surface-variant min-w-[200px] leading-relaxed">
          We use necessary cookies to keep you signed in. If you accept, campaign pages also use
          Google Ads and Meta measurement to count enquiries from ads. Nothing loads until you accept.{' '}
          <a href="/privacy" className="text-primary hover:text-on-primary-container underline underline-offset-2 transition-colors">
            Privacy policy
          </a>
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={decline}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-border-subtle text-on-surface-variant hover:border-primary/30 hover:text-on-surface transition-colors"
          >
            <X size={11} /> Decline
          </button>
          <button
            onClick={accept}
            className="text-xs px-4 py-1.5 rounded-lg bg-primary hover:opacity-90 text-white font-semibold transition-colors shadow-soft"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  )
}

/** Re-opens the cookie consent banner so visitors can update or withdraw consent */
// eslint-disable-next-line react-refresh/only-export-components
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT))
}

/** Returns current consent state — use in analytics hooks to gate tracking */
// eslint-disable-next-line react-refresh/only-export-components
export function getCookieConsent(): 'accepted' | 'declined' | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'accepted' ? 'accepted' : v === 'declined' ? 'declined' : null
  } catch {
    return null
  }
}
