export const GA_MEASUREMENT_ID = 'G-QL0RJ8863V'
export const ANALYTICS_CONSENT_STORAGE_KEY = 'ic-analytics-consent'
export const GOOGLE_TAG_SCRIPT_ID = 'ic-google-tag'

export type AnalyticsConsent = 'granted' | 'denied'

type AnalyticsWindow = Window & {
  __icGoogleAnalyticsActivated?: boolean
  dataLayer?: IArguments[]
  gtag?: (...args: unknown[]) => void
}

const deniedConsent = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
} as const

/** Returns the persisted choice, or null when the visitor has not made one yet. */
export function getAnalyticsConsent(): AnalyticsConsent | null {
  try {
    const saved = localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)
    return saved === 'granted' || saved === 'denied' ? saved : null
  } catch {
    return null
  }
}

/** Persists the visitor's choice without letting unavailable storage break the app. */
export function saveAnalyticsConsent(consent: AnalyticsConsent): void {
  try {
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, consent)
  } catch {
    // Private browsing or browser policy can disable storage. The in-memory UI still works.
  }
}

/**
 * Starts GA only after an explicit opt-in. This is Basic Consent Mode: no Google
 * tag or network request exists before this function is called.
 */
export function enableGoogleAnalytics(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const analyticsWindow = window as AnalyticsWindow
  if (analyticsWindow.__icGoogleAnalyticsActivated) return
  analyticsWindow.__icGoogleAnalyticsActivated = true

  analyticsWindow.dataLayer ??= []
  analyticsWindow.gtag ??= function () {
    // gtag.js consumes its queue as Arguments objects, as in Google's standard snippet.
    analyticsWindow.dataLayer?.push(arguments)
  }

  analyticsWindow.gtag('consent', 'default', deniedConsent)
  analyticsWindow.gtag('consent', 'update', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  analyticsWindow.gtag('js', new Date())
  analyticsWindow.gtag('config', GA_MEASUREMENT_ID, { send_page_view: true })

  if (document.getElementById(GOOGLE_TAG_SCRIPT_ID)) return

  const script = document.createElement('script')
  script.id = GOOGLE_TAG_SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`
  document.head.append(script)
}
