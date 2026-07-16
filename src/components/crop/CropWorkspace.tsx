import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Check,
  Ratio,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Separator } from '@/components/ui/separator'
import { useCropper } from '@/hooks/use-cropper'
import { useImageSession } from '@/stores/image-session'
import { cn } from '@/lib/utils'

const ASPECT_PRESETS: { key: string; value: number }[] = [
  { key: 'free', value: NaN },
  { key: '1:1', value: 1 },
  { key: '4:3', value: 4 / 3 },
  { key: '3:4', value: 3 / 4 },
  { key: '16:9', value: 16 / 9 },
  { key: '9:16', value: 9 / 16 },
  { key: '3:2', value: 3 / 2 },
  { key: '2:3', value: 2 / 3 },
]

export function CropWorkspace() {
  const { t } = useTranslation()
  const working = useImageSession((s) => s.working)
  const fillMode = useImageSession((s) => s.fillMode)
  const fillColor = useImageSession((s) => s.fillColor)
  const setFillMode = useImageSession((s) => s.setFillMode)
  const setFillColor = useImageSession((s) => s.setFillColor)
  const applyCanvas = useImageSession((s) => s.applyCanvas)
  const isBusy = useImageSession((s) => s.isBusy)

  const imgRef = useRef<HTMLImageElement>(null)
  const imageKey = working?.meta.id ?? null
  const { controls } = useCropper(imgRef, !!working, imageKey)

  const [aspectKey, setAspectKey] = useState('free')
  const [customW, setCustomW] = useState('16')
  const [customH, setCustomH] = useState('9')
  const [angle, setAngle] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const k = e.key.toLowerCase()
      if (k === 'r' && !e.shiftKey) {
        controls.rotate(90)
        setAngle((a) => (a + 90) % 360)
      } else if (k === 'r' && e.shiftKey) {
        controls.rotate(-90)
        setAngle((a) => (a - 90 + 360) % 360)
      } else if (k === 'h') {
        controls.flipH()
      } else if (k === 'v') {
        controls.flipV()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [controls])

  if (!working) return null

  const applyAspect = (key: string, value: number) => {
    setAspectKey(key)
    controls.setAspectRatio(Number.isNaN(value) ? NaN : value)
  }

  const applyCustomAspect = () => {
    const w = Number(customW)
    const h = Number(customH)
    if (w > 0 && h > 0) {
      setAspectKey('custom')
      controls.setAspectRatio(w / h)
    }
  }

  const handleApply = async () => {
    const fill =
      fillMode === 'transparent' ? 'transparent' : fillColor || '#ffffff'
    const canvas = controls.getCroppedCanvas({
      maxWidth: 16000,
      maxHeight: 16000,
      fillColor: fill,
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'high',
    })
    if (canvas) await applyCanvas(canvas, 'crop')
  }

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="relative min-h-[280px] flex-1 checkerboard lg:min-h-0">
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden p-2">
          <img
            key={working.meta.id}
            ref={imgRef}
            src={working.objectUrl}
            alt={working.meta.name}
            className="max-h-full max-w-full block"
            style={{ maxHeight: '100%', maxWidth: '100%' }}
          />
        </div>
      </div>

      <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t border-border bg-card p-4 lg:w-72 lg:border-l lg:border-t-0">
        <div>
          <Label className="mb-2 flex items-center gap-1.5">
            <Ratio className="h-3.5 w-3.5" />
            {t('crop.aspect')}
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {ASPECT_PRESETS.map((p) => (
              <Button
                key={p.key}
                size="sm"
                variant={aspectKey === p.key ? 'default' : 'outline'}
                className="h-7 px-2 text-xs"
                onClick={() =>
                  applyAspect(
                    p.key,
                    p.key === 'free' ? NaN : p.value,
                  )
                }
              >
                {p.key === 'free' ? t('crop.free') : p.key}
              </Button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Input
              type="number"
              min={1}
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              className="h-8"
              aria-label="Custom aspect width"
            />
            <span className="text-muted-foreground">:</span>
            <Input
              type="number"
              min={1}
              value={customH}
              onChange={(e) => setCustomH(e.target.value)}
              className="h-8"
              aria-label="Custom aspect height"
            />
            <Button size="sm" variant="secondary" onClick={applyCustomAspect}>
              {t('crop.custom')}
            </Button>
          </div>
        </div>

        <Separator />

        <div>
          <Label className="mb-2 block">{t('crop.rotate')}</Label>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="icon"
              variant="outline"
              title={t('crop.rotateLeft')}
              onClick={() => {
                controls.rotate(-90)
                setAngle((a) => (a - 90 + 360) % 360)
              }}
            >
              <RotateCcw />
            </Button>
            <Button
              size="icon"
              variant="outline"
              title={t('crop.rotateRight')}
              onClick={() => {
                controls.rotate(90)
                setAngle((a) => (a + 90) % 360)
              }}
            >
              <RotateCw />
            </Button>
            <Button size="icon" variant="outline" title={t('crop.flipH')} onClick={() => controls.flipH()}>
              <FlipHorizontal2 />
            </Button>
            <Button size="icon" variant="outline" title={t('crop.flipV')} onClick={() => controls.flipV()}>
              <FlipVertical2 />
            </Button>
            <Button size="icon" variant="outline" title={t('crop.zoomIn')} onClick={() => controls.zoom(0.1)}>
              <ZoomIn />
            </Button>
            <Button size="icon" variant="outline" title={t('crop.zoomOut')} onClick={() => controls.zoom(-0.1)}>
              <ZoomOut />
            </Button>
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{t('crop.angle')}</span>
              <span>{angle}°</span>
            </div>
            <Slider
              min={-180}
              max={180}
              step={1}
              value={[angle > 180 ? angle - 360 : angle]}
              onValueChange={([v]) => {
                const next = v ?? 0
                setAngle(next < 0 ? next + 360 : next)
                controls.rotateTo(next)
              }}
            />
          </div>
        </div>

        <Separator />

        <div>
          <Label className="mb-2 block">{t('crop.fillMode')}</Label>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={fillMode === 'transparent' ? 'default' : 'outline'}
              className="flex-1"
              onClick={() => setFillMode('transparent')}
            >
              {t('crop.transparent')}
            </Button>
            <Button
              size="sm"
              variant={fillMode === 'solid' ? 'default' : 'outline'}
              className="flex-1"
              onClick={() => setFillMode('solid')}
            >
              {t('crop.solid')}
            </Button>
          </div>
          {fillMode === 'solid' && (
            <div className="mt-2 flex items-center gap-2">
              <Label htmlFor="fill-color" className="text-xs text-muted-foreground">
                {t('crop.fillColor')}
              </Label>
              <input
                id="fill-color"
                type="color"
                value={fillColor}
                onChange={(e) => setFillColor(e.target.value)}
                className={cn('h-8 w-12 cursor-pointer rounded border border-input bg-transparent p-0.5')}
              />
              <Input
                value={fillColor}
                onChange={(e) => setFillColor(e.target.value)}
                className="h-8 font-mono text-xs"
              />
            </div>
          )}
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">{t('crop.hint')}</p>
        <p className="text-[11px] text-muted-foreground/80">{t('crop.shortcuts')}</p>

        <div className="mt-auto flex flex-col gap-2 pt-2">
          <Button variant="outline" onClick={() => { controls.reset(); setAngle(0); setAspectKey('free') }}>
            {t('crop.reset')}
          </Button>
          <Button onClick={() => void handleApply()} disabled={isBusy}>
            <Check />
            {t('crop.apply')}
          </Button>
        </div>
      </aside>
    </div>
  )
}
