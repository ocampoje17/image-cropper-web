import { Header } from '@/components/layout/Header'
import { Dropzone } from '@/components/upload/Dropzone'
import { Workspace } from '@/components/workspace/Workspace'
import { AnalyticsConsentBanner } from '@/components/analytics/AnalyticsConsentBanner'
import { useImageSession } from '@/stores/image-session'

export default function App() {
  const working = useImageSession((s) => s.working)

  return (
    <div className="flex h-full flex-col">
      <Header />
      <main className="flex min-h-0 flex-1 flex-col">{working ? <Workspace /> : <Dropzone />}</main>
      <AnalyticsConsentBanner />
    </div>
  )
}
