import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { useImageSession } from '@/stores/image-session'
import { createCanvasFromSource } from '@/lib/image/canvas'
import { encodeCanvas } from '@/lib/image/encode'
import { downloadBlob, basenameWithoutExt, formatBytes } from '@/lib/utils'
import type { OutputFormat } from '@/lib/image/types'
import {
  FORMAT_EXTENSIONS,
  FORMAT_LABELS,
  formatNeedsQuality,
  formatSupportsAlpha,
} from '@/lib/image/types'

const ALL_FORMATS: OutputFormat[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/bmp',
  'image/x-icon',
]

export function ConvertPanel() {
  const { t } = useTranslation()
  const working = useImageSession((s) => s.working)
  const exportFormat = useImageSession((s) => s.exportFormat)
  const exportQuality = useImageSession((s) => s.exportQuality)
  const fillColor = useImageSession((s) => s.fillColor)
  const fillMode = useImageSession((s) => s.fillMode)
  const setExportFormat = useImageSession((s) => s.setExportFormat)
  const setExportQuality = useImageSession((s) => s.setExportQuality)
  const setBusy = useImageSession((s) => s.setBusy)
  const setError = useImageSession((s) => s.setError)
  const isBusy = useImageSession((s) => s.isBusy)

  const [lastSize, setLastSize] = useState<number | null>(null)

  if (!working) return null

  const qualityPct = Math.round(exportQuality * 100)
  const needsFlatten = !formatSupportsAlpha(exportFormat)

  const handleDownload = async () => {
    setBusy(true, 'encoding')
    setError(null)
    try {
      const canvas = createCanvasFromSource(
        working.bitmap,
        working.meta.width,
        working.meta.height,
      )
      const blob = await encodeCanvas(canvas, {
        format: exportFormat,
        quality: exportQuality,
        fillColor: fillMode === 'solid' ? fillColor : '#ffffff',
      })
      setLastSize(blob.size)
      const name = `${basenameWithoutExt(working.meta.name)}.${FORMAT_EXTENSIONS[exportFormat]}`
      downloadBlob(blob, name)
    } catch {
      setError('ENCODE_FAILED')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="relative flex min-h-[240px] flex-1 items-center justify-center checkerboard p-4 lg:min-h-0">
        <img
          src={working.objectUrl}
          alt={working.meta.name}
          className="max-h-full max-w-full object-contain shadow-md"
        />
      </div>
      <aside className="flex w-full shrink-0 flex-col gap-4 border-t border-border bg-card p-4 lg:w-72 lg:border-l lg:border-t-0">
        <div className="space-y-2">
          <Label>{t('convert.format')}</Label>
          <div className="flex flex-wrap gap-1.5">
            {ALL_FORMATS.map((f) => (
              <Button
                key={f}
                size="sm"
                variant={exportFormat === f ? 'default' : 'outline'}
                onClick={() => setExportFormat(f)}
              >
                {FORMAT_LABELS[f]}
              </Button>
            ))}
          </div>
        </div>

        {formatNeedsQuality(exportFormat) && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <Label>{t('convert.quality')}</Label>
              <span className="text-muted-foreground">{qualityPct}</span>
            </div>
            <Slider
              min={1}
              max={100}
              step={1}
              value={[qualityPct]}
              onValueChange={([v]) => setExportQuality((v ?? 90) / 100)}
            />
          </div>
        )}

        {needsFlatten && (
          <div className="flex gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{t('convert.alphaWarning')}</span>
          </div>
        )}

        <div className="rounded-md bg-muted/60 px-3 py-2 text-sm">
          <div>{t('meta.size', { size: formatBytes(working.meta.byteLength) })}</div>
          {lastSize != null && (
            <div className="mt-1 text-xs text-muted-foreground">
              Last download: {formatBytes(lastSize)}
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground">{t('convert.hint')}</p>

        <Button className="mt-auto" onClick={() => void handleDownload()} disabled={isBusy}>
          <Download />
          {t('convert.download')}
        </Button>
      </aside>
    </div>
  )
}
