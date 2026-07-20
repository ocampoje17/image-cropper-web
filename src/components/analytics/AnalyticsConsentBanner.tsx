import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  enableGoogleAnalytics,
  getAnalyticsConsent,
  saveAnalyticsConsent,
  type AnalyticsConsent,
} from '@/lib/analytics'
import { Button } from '@/components/ui/button'

export function AnalyticsConsentBanner() {
  const { t } = useTranslation()
  const [consent, setConsent] = useState<AnalyticsConsent | null>(() => getAnalyticsConsent())

  useEffect(() => {
    if (consent === 'granted') enableGoogleAnalytics()
  }, [consent])

  const chooseConsent = (choice: AnalyticsConsent) => {
    saveAnalyticsConsent(choice)
    setConsent(choice)
  }

  if (consent) return null

  return (
    <section
      role="dialog"
      aria-labelledby="analytics-consent-title"
      aria-describedby="analytics-consent-description"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xl sm:inset-x-6 sm:bottom-6 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-1.5">
          <h2 id="analytics-consent-title" className="text-sm font-semibold">
            {t('analytics.title')}
          </h2>
          <p id="analytics-consent-description" className="text-sm leading-5 text-muted-foreground">
            {t('analytics.description')}
          </p>
          <p className="text-xs leading-5 text-muted-foreground">
            {t('analytics.imagePrivacy')}{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:text-primary/80"
            >
              {t('analytics.googlePrivacy')}
            </a>
          </p>
        </div>
        <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" type="button" onClick={() => chooseConsent('denied')}>
            {t('analytics.decline')}
          </Button>
          <Button type="button" onClick={() => chooseConsent('granted')}>
            {t('analytics.accept')}
          </Button>
        </div>
      </div>
    </section>
  )
}
