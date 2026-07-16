import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { useImageSession } from '@/stores/image-session'
import { compressImage } from '@/lib/image/compress'
import { createCanvasFromSource } from '@/lib/image/canvas'
import { encodeCanvas } from '@/lib/image/encode'
import { formatBytes } from '@/lib/utils'
import type { OutputFormat } from '@/lib/image/types'
import { FORMAT_LABELS, formatNeedsQuality } from '@/lib/image/types'

const COMPRESS_FORMATS: OutputFormat[] = ['image/jpeg', 'image/webp', 'image/avif', 'image/png']

export function CompressPanel() {
  const { t } = useTranslation()
  const working = useImageSession((s) => s.working)
  const fillColor = useImageSession((s) => s.fillColor)
  const applyBlob = useImageSession((s) => s.applyBlob)
  const setBusy = useImageSession((s) => s.setBusy)
  const isBusy = useImageSession((s) => s.isBusy)
  const exportFormat = useImageSession((s) => s.exportFormat)
  const setExportFormat = useImageSession((s) => s.setExportFormat)

  const [quality, setQuality] = useState(80)
  const [targetKb, setTargetKb] = useState('')
  const [estimate, setEstimate] = useState<number | null>(null)
  const [format, setFormat] = useState<OutputFormat>(
    COMPRESS_FORMATS.includes(exportFormat) ? exportFormat : 'image/jpeg',
  )

  useEffect(() => {
    if (!working) return
    let cancelled = false
    const run = async () => {
      try {
        const canvas = createCanvasFromSource(
          working.bitmap,
          working.meta.width,
          working.meta.height,
        )
        const size = (
          await encodeCanvas(canvas, {
            format,
            quality: quality / 100,
            fillColor,
          })
        ).size
        if (!cancelled) setEstimate(size)
      } catch {
        if (!cancelled) setEstimate(null)
      }
    }
    const tmr = window.setTimeout(() => void run(), 300)
    return () => {
      cancelled = true
      window.clearTimeout(tmr)
    }
  }, [working, quality, format, fillColor])

  if (!working) return null

  const handleApply = async () => {
    setBusy(true, 'encoding')
    try {
      const result = await compressImage(
        working.bitmap,
        working.meta.width,
        working.meta.height,
        format,
        {
          quality: quality / 100,
          targetBytes: targetKb ? Number(targetKb) * 1024 : undefined,
          fillColor,
        },
      )
      setExportFormat(format)
      await applyBlob(result.blob, 'compress', format)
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
          <Label>{t('compress.format')}</Label>
          <div className="flex flex-wrap gap-1.5">
            {COMPRESS_FORMATS.map((f) => (
              <Button
                key={f}
                size="sm"
                variant={format === f ? 'default' : 'outline'}
                onClick={() => setFormat(f)}
              >
                {FORMAT_LABELS[f]}
              </Button>
            ))}
          </div>
        </div>

        {formatNeedsQuality(format) && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <Label>{t('compress.quality')}</Label>
              <span className="text-muted-foreground">{quality}</span>
            </div>
            <Slider
              min={1}
              max={100}
              step={1}
              value={[quality]}
              onValueChange={([v]) => setQuality(v ?? 80)}
            />
          </div>
        )}

        {formatNeedsQuality(format) && (
          <div className="space-y-1.5">
            <Label htmlFor="targetKb">{t('compress.targetSize')}</Label>
            <Input
              id="targetKb"
              type="number"
              min={1}
              placeholder="e.g. 200"
              value={targetKb}
              onChange={(e) => setTargetKb(e.target.value)}
            />
          </div>
        )}

        <div className="rounded-md bg-muted/60 px-3 py-2 text-sm">
          <span className="text-muted-foreground">{t('compress.estimated')}: </span>
          <strong>{estimate != null ? formatBytes(estimate) : '…'}</strong>
          <div className="mt-1 text-xs text-muted-foreground">
            {t('meta.size', { size: formatBytes(working.meta.byteLength) })}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">{t('compress.hint')}</p>

        <Button className="mt-auto" onClick={() => void handleApply()} disabled={isBusy}>
          <Check />
          {t('compress.apply')}
        </Button>
      </aside>
    </div>
  )
}
