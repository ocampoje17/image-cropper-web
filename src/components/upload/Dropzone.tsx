import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImagePlus, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useImageSession } from '@/stores/image-session'

export function Dropzone() {
  const { t } = useTranslation()
  const loadFile = useImageSession((s) => s.loadFile)
  const isBusy = useImageSession((s) => s.isBusy)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const onFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0]
      if (file) void loadFile(file)
    },
    [loadFile],
  )

  return (
    <div className="flex h-full flex-1 flex-col items-center justify-center p-6">
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click()
        }}
        onDragEnter={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          onFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'flex w-full max-w-xl cursor-pointer flex-col items-center gap-4 rounded-2xl border-2 border-dashed px-8 py-16 transition-colors',
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-border bg-card hover:border-primary/50 hover:bg-accent/40',
        )}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ImagePlus className="h-8 w-8" />
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold">{t('upload.title')}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t('upload.subtitle')}</p>
          <p className="mt-3 text-xs text-muted-foreground">{t('upload.formats')}</p>
        </div>
        <Button type="button" disabled={isBusy} onClick={(e) => e.stopPropagation()}>
          <span
            onClick={(e) => {
              e.stopPropagation()
              inputRef.current?.click()
            }}
          >
            {t('upload.browse')}
          </span>
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.bmp,.ico"
          className="hidden"
          onChange={(e) => onFiles(e.target.files)}
        />
      </div>
      <p className="mt-6 flex max-w-md items-center gap-2 text-center text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
        {t('app.privacy')}
      </p>
    </div>
  )
}
