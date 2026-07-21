import { useEffect, useRef, useState } from 'react'
import type { BaseThumb } from '@/lib/lut/thumb-grade'
import { requestLutThumb } from '@/lib/lut/thumb-queue'
import {
  lutThumbCache,
  thumbCacheKey,
  THUMB_AMOUNT_KEY,
  THUMB_MAX_EDGE,
} from '@/lib/lut/thumb-cache'

export type LutThumbStatus = 'idle' | 'loading' | 'ready' | 'error'

/**
 * Lazy-load a graded list thumbnail when `elementRef` intersects `root`.
 * `lutId` null = Original (ungraded base).
 */
export function useLutThumb(opts: {
  imageId: string | null
  lutId: string | null
  base: BaseThumb | null
  /** Scroll container for IntersectionObserver (library list). */
  root: Element | null
  enabled?: boolean
}) {
  const { imageId, lutId, base, root, enabled = true } = opts
  const elementRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<LutThumbStatus>('idle')
  const [url, setUrl] = useState<string | null>(null)
  const genRef = useRef(0)

  // Sync cache hit without waiting for IO
  useEffect(() => {
    if (!enabled || !imageId || !base) {
      setStatus('idle')
      setUrl(null)
      return
    }
    const key = thumbCacheKey(
      imageId,
      lutId ?? '__original__',
      THUMB_MAX_EDGE,
      THUMB_AMOUNT_KEY,
    )
    const hit = lutThumbCache.get(key)
    if (hit) {
      setUrl(hit)
      setStatus('ready')
    } else {
      setUrl(null)
      setStatus('idle')
    }
  }, [enabled, imageId, lutId, base])

  useEffect(() => {
    if (!enabled || !imageId || !base) return
    const el = elementRef.current
    if (!el) return

    let cancelled = false
    const gen = ++genRef.current

    const load = () => {
      if (cancelled || gen !== genRef.current) return
      const key = thumbCacheKey(
        imageId,
        lutId ?? '__original__',
        THUMB_MAX_EDGE,
        THUMB_AMOUNT_KEY,
      )
      const hit = lutThumbCache.get(key)
      if (hit) {
        setUrl(hit)
        setStatus('ready')
        return
      }
      setStatus((s) => (s === 'ready' ? s : 'loading'))
      void requestLutThumb({
        imageId,
        lutId,
        base,
        boost: true,
      })
        .then((u) => {
          if (cancelled || gen !== genRef.current) return
          setUrl(u)
          setStatus('ready')
        })
        .catch(() => {
          if (cancelled || gen !== genRef.current) return
          setStatus('error')
        })
    }

    if (typeof IntersectionObserver === 'undefined') {
      load()
      return () => {
        cancelled = true
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) load()
        }
      },
      {
        root,
        rootMargin: '120px 0px',
        threshold: 0.01,
      },
    )
    io.observe(el)

    // If already visible (e.g. first paint), trigger once
    const rect = el.getBoundingClientRect()
    const rootRect = root?.getBoundingClientRect()
    if (rootRect) {
      const visible =
        rect.bottom >= rootRect.top - 120 && rect.top <= rootRect.bottom + 120
      if (visible) load()
    } else if (rect.top < window.innerHeight + 120 && rect.bottom > -120) {
      load()
    }

    return () => {
      cancelled = true
      io.disconnect()
    }
  }, [enabled, imageId, lutId, base, root])

  return { elementRef, status, url }
}
