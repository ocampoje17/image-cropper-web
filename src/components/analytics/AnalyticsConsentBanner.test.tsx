import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import i18n from '@/i18n'
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  GOOGLE_TAG_SCRIPT_ID,
} from '@/lib/analytics'
import { AnalyticsConsentBanner } from './AnalyticsConsentBanner'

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

beforeEach(async () => {
  localStorage.clear()
  resetGoogleAnalytics()
  await i18n.changeLanguage('en')
})

describe('AnalyticsConsentBanner', () => {
  test('shows once without loading Google Analytics before a choice', () => {
    render(<AnalyticsConsentBanner />)

    expect(screen.getByRole('dialog', { name: 'Allow usage analytics?' })).not.toBeNull()
    expect(document.getElementById(GOOGLE_TAG_SCRIPT_ID)).toBeNull()
    expect((window as TestAnalyticsWindow).dataLayer).toBeUndefined()
  })

  test('persists a decline and never loads the Google tag', () => {
    render(<AnalyticsConsentBanner />)

    fireEvent.click(screen.getByRole('button', { name: 'No, thanks' }))

    expect(localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('denied')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.getElementById(GOOGLE_TAG_SCRIPT_ID)).toBeNull()
  })

  test('persists an acceptance and configures the tag only once in Strict Mode', async () => {
    render(
      <StrictMode>
        <AnalyticsConsentBanner />
      </StrictMode>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Allow analytics' }))

    await waitFor(() => {
      expect(document.getElementById(GOOGLE_TAG_SCRIPT_ID)).not.toBeNull()
    })
    expect(localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('granted')
    expect(document.querySelectorAll(`#${GOOGLE_TAG_SCRIPT_ID}`)).toHaveLength(1)
    expect(
      ((window as TestAnalyticsWindow).dataLayer ?? []).filter((command) => command[0] === 'config'),
    ).toHaveLength(1)
  })

  test('honors a previous choice without showing the banner again', async () => {
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'granted')
    render(<AnalyticsConsentBanner />)

    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => {
      expect(document.getElementById(GOOGLE_TAG_SCRIPT_ID)).not.toBeNull()
    })
  })

  test('honors a previous decline without loading Google Analytics', () => {
    localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'denied')
    render(<AnalyticsConsentBanner />)

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.getElementById(GOOGLE_TAG_SCRIPT_ID)).toBeNull()
  })

  test('uses the active Vietnamese translation', async () => {
    await i18n.changeLanguage('vi')
    render(<AnalyticsConsentBanner />)

    expect(screen.getByRole('dialog', { name: 'Cho phép đo lường lượt sử dụng?' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Đồng ý' })).not.toBeNull()
  })
})
