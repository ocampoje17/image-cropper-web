import { useTranslation } from 'react-i18next'
import {
  Crop,
  Scaling,
  FileDown,
  RefreshCw,
  Undo2,
  Download,
  ImagePlus,
  Loader2,
  Palette,
} from 'lucide-react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { CropWorkspace } from '@/components/crop/CropWorkspace'
import { ResizePanel } from '@/components/resize/ResizePanel'
import { CompressPanel } from '@/components/compress/CompressPanel'
import { ConvertPanel } from '@/components/convert/ConvertPanel'
import { LutPanel } from '@/components/lut/LutPanel'
import { useImageSession } from '@/stores/image-session'
import type { ActiveTool, OutputFormat } from '@/lib/image/types'
import { FORMAT_EXTENSIONS, formatSupportsAlpha } from '@/lib/image/types'
import { createCanvasFromSource } from '@/lib/image/canvas'
import { encodeCanvas } from '@/lib/image/encode'
import { basenameWithoutExt, downloadBlob, formatBytes } from '@/lib/utils'
import { megapixels } from '@/lib/image/limits'

export function Workspace() {
  const { t } = useTranslation()
  const working = useImageSession((s) => s.working)
  const activeTool = useImageSession((s) => s.activeTool)
  const setActiveTool = useImageSession((s) => s.setActiveTool)
  const undo = useImageSession((s) => s.undo)
  const resetToSource = useImageSession((s) => s.resetToSource)
  const clear = useImageSession((s) => s.clear)
  const history = useImageSession((s) => s.history)
  const exportFormat = useImageSession((s) => s.exportFormat)
  const exportQuality = useImageSession((s) => s.exportQuality)
  const fillColor = useImageSession((s) => s.fillColor)
  const fillMode = useImageSession((s) => s.fillMode)
  const warningMegapixels = useImageSession((s) => s.warningMegapixels)
  const isBusy = useImageSession((s) => s.isBusy)
  const busyLabel = useImageSession((s) => s.busyLabel)
  const error = useImageSession((s) => s.error)
  const setBusy = useImageSession((s) => s.setBusy)
  const setError = useImageSession((s) => s.setError)

  if (!working) return null

  const handleDownload = async () => {
    setBusy(true, 'encoding')
    setError(null)
    try {
      const canvas = createCanvasFromSource(
        working.bitmap,
        working.meta.width,
        working.meta.height,
      )
      const format: OutputFormat = exportFormat
      const blob = await encodeCanvas(canvas, {
        format,
        quality: exportQuality,
        fillColor:
          fillMode === 'solid' || !formatSupportsAlpha(format) ? fillColor || '#ffffff' : undefined,
      })
      downloadBlob(
        blob,
        `${basenameWithoutExt(working.meta.name)}.${FORMAT_EXTENSIONS[format]}`,
      )
    } catch {
      setError('ENCODE_FAILED')
    } finally {
      setBusy(false)
    }
  }

  const busyText =
    busyLabel === 'loading'
      ? t('actions.loading')
      : busyLabel === 'applying'
        ? t('actions.applying')
        : busyLabel === 'encoding'
          ? t('actions.encoding')
          : busyLabel === 'lut-import'
            ? t('lut.importing')
            : busyLabel === 'lut-match'
              ? t('lut.matching')
              : t('actions.busy')

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/50 px-3 py-2">
        <Tabs
          value={activeTool}
          onValueChange={(v) => setActiveTool(v as ActiveTool)}
        >
          <TabsList>
            <TabsTrigger value="crop">
              <Crop />
              <span className="hidden sm:inline">{t('tools.crop')}</span>
            </TabsTrigger>
            <TabsTrigger value="resize">
              <Scaling />
              <span className="hidden sm:inline">{t('tools.resize')}</span>
            </TabsTrigger>
            <TabsTrigger value="compress">
              <FileDown />
              <span className="hidden sm:inline">{t('tools.compress')}</span>
            </TabsTrigger>
            <TabsTrigger value="convert">
              <RefreshCw />
              <span className="hidden sm:inline">{t('tools.convert')}</span>
            </TabsTrigger>
            <TabsTrigger value="lut">
              <Palette />
              <span className="hidden sm:inline">{t('tools.lut')}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={history.length === 0 || isBusy}
            onClick={() => undo()}
          >
            <Undo2 />
            <span className="hidden sm:inline">{t('actions.undo')}</span>
          </Button>
          <Button variant="ghost" size="sm" disabled={isBusy} onClick={() => resetToSource()}>
            <RefreshCw />
            <span className="hidden sm:inline">{t('actions.reset')}</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => clear()}>
            <ImagePlus />
            <span className="hidden sm:inline">{t('actions.newFile')}</span>
          </Button>
          <Button size="sm" disabled={isBusy} onClick={() => void handleDownload()}>
            {isBusy ? <Loader2 className="animate-spin" /> : <Download />}
            {t('actions.download')}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
        <span className="truncate font-medium text-foreground">{working.meta.name}</span>
        <span>
          {t('meta.dimensions', { w: working.meta.width, h: working.meta.height })}
        </span>
        <span>{t('meta.size', { size: formatBytes(working.meta.byteLength) })}</span>
        {warningMegapixels && (
          <span className="text-amber-600 dark:text-amber-400">
            {t('meta.megapixelWarn', {
              mp: megapixels(working.meta.width, working.meta.height).toFixed(1),
            })}
          </span>
        )}
        {error && (
          <span className="text-destructive">
            {t(`errors.${error}`, { defaultValue: error })}
          </span>
        )}
        {isBusy && (
          <span className="inline-flex items-center gap-1 text-primary">
            <Loader2 className="h-3 w-3 animate-spin" />
            {busyText}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1">
        {activeTool === 'crop' && <CropWorkspace />}
        {activeTool === 'resize' && <ResizePanel />}
        {activeTool === 'compress' && <CompressPanel />}
        {activeTool === 'convert' && <ConvertPanel />}
        {activeTool === 'lut' && <LutPanel />}
      </div>
    </div>
  )
}
