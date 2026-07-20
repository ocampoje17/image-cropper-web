import { beforeEach, describe, expect, test } from 'vitest'
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  enableGoogleAnalytics,
  GA_MEASUREMENT_ID,
  getAnalyticsConsent,
  GOOGLE_TAG_SCRIPT_ID,
  saveAnalyticsConsent,
} from './analytics'

type TestAnalyticsWindow = Window & {
  __icGoogleAnalyticsActivated?: boolean
  dataLayer?: IArguments[]
  gtag?: (...args: unknown[]) => void
}

function resetGoogleAnalytics() {
  document.getElementById(GOOGLE_TAG_SCRIPT_ID)?.remove()
  const analyticsWindow = window as TestAnalyticsWindow
  delete analyticsWindow.__icGoogleAnalyticsActivated
  delete analyticsWindow.dataLayer
  delete analyticsWindow.gtag
}

beforeEach(() => {
  localStorage.clear()
  resetGoogleAnalytics()
})

describe('analytics consent storage', () => {
  test('accepts only the supported stored values', () => {
    expect(getAnalyticsConsent()).toBeNull()

    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'unexpected')
    expect(getAnalyticsConsent()).toBeNull()

    saveAnalyticsConsent('granted')
    expect(getAnalyticsConsent()).toBe('granted')

    saveAnalyticsConsent('denied')
    expect(getAnalyticsConsent()).toBe('denied')
  })
})

describe('enableGoogleAnalytics', () => {
  test('loads and configures the Google tag once after consent', () => {
    enableGoogleAnalytics()
    enableGoogleAnalytics()

    const script = document.getElementById(GOOGLE_TAG_SCRIPT_ID) as HTMLScriptElement | null
    expect(script).not.toBeNull()
    expect(script?.src).toContain(`gtag/js?id=${GA_MEASUREMENT_ID}`)

    const dataLayer = (window as TestAnalyticsWindow).dataLayer ?? []
    const commands = dataLayer.map((command) => Array.from(command))
    expect(commands.filter((command) => command[0] === 'config')).toHaveLength(1)
    expect(commands).toContainEqual([
      'consent',
      'update',
      {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ])
    expect(Object.prototype.toString.call(dataLayer[0])).toBe('[object Arguments]')
  })
})
