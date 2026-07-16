import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Link2, Link2Off } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { useImageSession } from '@/stores/image-session'
import { resizeToCanvas } from '@/lib/image/resize'

const PRESETS = [
  { label: 'HD', w: 1280, h: 720 },
  { label: 'Full HD', w: 1920, h: 1080 },
  { label: '1K²', w: 1080, h: 1080 },
  { label: '4K', w: 3840, h: 2160 },
]

export function ResizePanel() {
  const { t } = useTranslation()
  const working = useImageSession((s) => s.working)
  const applyCanvas = useImageSession((s) => s.applyCanvas)
  const isBusy = useImageSession((s) => s.isBusy)

  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [lock, setLock] = useState(true)
  const [percent, setPercent] = useState(100)

  useEffect(() => {
    if (!working) return
    setWidth(working.meta.width)
    setHeight(working.meta.height)
    setPercent(100)
  }, [working?.meta.id, working?.meta.width, working?.meta.height, working])

  if (!working) return null

  const aspect = working.meta.width / working.meta.height

  const onWidth = (v: number) => {
    setWidth(v)
    if (lock && v > 0) setHeight(Math.max(1, Math.round(v / aspect)))
  }

  const onHeight = (v: number) => {
    setHeight(v)
    if (lock && v > 0) setWidth(Math.max(1, Math.round(v * aspect)))
  }

  const onPercent = (p: number) => {
    setPercent(p)
    setWidth(Math.max(1, Math.round((working.meta.width * p) / 100)))
    setHeight(Math.max(1, Math.round((working.meta.height * p) / 100)))
  }

  const handleApply = async () => {
    const canvas = resizeToCanvas(working.bitmap, {
      width: Math.max(1, width),
      height: Math.max(1, height),
    })
    await applyCanvas(canvas, 'resize')
  }

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="relative flex min-h-[240px] flex-1 items-center justify-center checkerboard p-4 lg:min-h-0">
        <img
          src={working.objectUrl}
          alt={working.meta.name}
          className="max-h-full max-w-full object-contain shadow-md"
          style={{
            width: Math.min(width, 800),
            height: 'auto',
            maxHeight: '100%',
          }}
        />
      </div>
      <aside className="flex w-full shrink-0 flex-col gap-4 border-t border-border bg-card p-4 lg:w-72 lg:border-l lg:border-t-0">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="rw">{t('resize.width')}</Label>
            <Input
              id="rw"
              type="number"
              min={1}
              value={width || ''}
              onChange={(e) => onWidth(Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rh">{t('resize.height')}</Label>
            <Input
              id="rh"
              type="number"
              min={1}
              value={height || ''}
              onChange={(e) => onHeight(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <Label htmlFor="lock" className="flex items-center gap-2">
            {lock ? <Link2 className="h-3.5 w-3.5" /> : <Link2Off className="h-3.5 w-3.5" />}
            {t('resize.lock')}
          </Label>
          <Switch id="lock" checked={lock} onCheckedChange={setLock} />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <Label>{t('resize.percent')}</Label>
            <span className="text-muted-foreground">{percent}%</span>
          </div>
          <Slider
            min={1}
            max={200}
            step={1}
            value={[percent]}
            onValueChange={([v]) => onPercent(v ?? 100)}
          />
        </div>

        <div>
          <Label className="mb-2 block">{t('resize.presets')}</Label>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setWidth(working.meta.width)
                setHeight(working.meta.height)
                setPercent(100)
              }}
            >
              {t('resize.original')}
            </Button>
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                size="sm"
                variant="outline"
                onClick={() => {
                  if (lock) {
                    // fit inside preset box keeping aspect
                    const scale = Math.min(p.w / working.meta.width, p.h / working.meta.height)
                    setWidth(Math.round(working.meta.width * scale))
                    setHeight(Math.round(working.meta.height * scale))
                    setPercent(Math.round(scale * 100))
                  } else {
                    setWidth(p.w)
                    setHeight(p.h)
                  }
                }}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </div>

        <Button className="mt-auto" onClick={() => void handleApply()} disabled={isBusy || width < 1 || height < 1}>
          <Check />
          {t('resize.apply')}
        </Button>
      </aside>
    </div>
  )
}
