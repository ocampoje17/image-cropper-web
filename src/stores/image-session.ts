import { create } from 'zustand'
import { decodeImage, releaseDecoded } from '@/lib/image/decode'
import type {
  ActiveTool,
  DecodedImage,
  FillMode,
  OutputFormat,
} from '@/lib/image/types'
import { mimeToOutputFormat } from '@/lib/image/types'

export interface SessionImage {
  meta: DecodedImage['meta']
  bitmap: ImageBitmap
  objectUrl: string
}

interface ImageSessionState {
  source: SessionImage | null
  working: SessionImage | null
  history: SessionImage[]
  activeTool: ActiveTool
  fillMode: FillMode
  fillColor: string
  exportFormat: OutputFormat
  exportQuality: number
  warningMegapixels: boolean
  isBusy: boolean
  busyLabel: string | null
  error: string | null
  /**
   * Bumps on load / apply / undo / reset so tools (e.g. LUT) can discard
   * ephemeral preview state even when meta.id is unchanged (reset while
   * still on source).
   */
  contentEpoch: number

  loadFile: (file: File) => Promise<void>
  setActiveTool: (tool: ActiveTool) => void
  setFillMode: (mode: FillMode) => void
  setFillColor: (color: string) => void
  setExportFormat: (format: OutputFormat) => void
  setExportQuality: (q: number) => void
  setBusy: (busy: boolean, label?: string | null) => void
  setError: (error: string | null) => void
  applyCanvas: (canvas: HTMLCanvasElement, nameSuffix?: string) => Promise<void>
  applyBlob: (blob: Blob, nameSuffix?: string, mime?: string) => Promise<void>
  undo: () => void
  resetToSource: () => void
  clear: () => void
}

function sessionFromDecoded(decoded: DecodedImage): SessionImage {
  return {
    meta: decoded.meta,
    bitmap: decoded.bitmap,
    objectUrl: decoded.objectUrl,
  }
}

function cloneSession(img: SessionImage): SessionImage {
  return {
    meta: { ...img.meta },
    bitmap: img.bitmap,
    objectUrl: img.objectUrl,
  }
}

function releaseSession(img: SessionImage | null) {
  if (!img) return
  try {
    img.bitmap.close()
  } catch {
    /* ignore */
  }
  URL.revokeObjectURL(img.objectUrl)
}

/**
 * Release session images uniquely by objectUrl, skipping URLs still in use.
 * History entries are shallow clones that share bitmap + objectUrl with source/working,
 * so identity checks (===) are unsafe — always key on objectUrl.
 */
function releaseSessions(
  images: Iterable<SessionImage | null | undefined>,
  keepUrls: Iterable<string> = [],
) {
  const keep = new Set(keepUrls)
  const released = new Set<string>()
  for (const img of images) {
    if (!img) continue
    const url = img.objectUrl
    if (keep.has(url) || released.has(url)) continue
    releaseSession(img)
    released.add(url)
  }
}

async function canvasToSession(
  canvas: HTMLCanvasElement,
  baseName: string,
  type: string,
): Promise<SessionImage> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('toBlob failed'))),
      'image/png',
    )
  })
  const bitmap = await createImageBitmap(blob)
  const objectUrl = URL.createObjectURL(blob)
  return {
    bitmap,
    objectUrl,
    meta: {
      id: crypto.randomUUID(),
      name: baseName,
      type,
      byteLength: blob.size,
      width: canvas.width,
      height: canvas.height,
    },
  }
}

const MAX_HISTORY = 10

function isUrlStillUsed(
  url: string,
  ...holders: Array<SessionImage | null | undefined | SessionImage[]>
): boolean {
  for (const holder of holders) {
    if (!holder) continue
    if (Array.isArray(holder)) {
      if (holder.some((h) => h.objectUrl === url)) return true
    } else if (holder.objectUrl === url) {
      return true
    }
  }
  return false
}

function pushHistory(
  history: SessionImage[],
  current: SessionImage,
  source: SessionImage | null,
): SessionImage[] {
  const next = [...history, cloneSession(current)]
  while (next.length > MAX_HISTORY) {
    const dropped = next.shift()
    if (!dropped) continue
    if (!isUrlStillUsed(dropped.objectUrl, source, current, next)) {
      releaseSession(dropped)
    }
  }
  return next
}

export const useImageSession = create<ImageSessionState>((set, get) => ({
  source: null,
  working: null,
  history: [],
  activeTool: 'crop',
  fillMode: 'transparent',
  fillColor: '#ffffff',
  exportFormat: 'image/png',
  exportQuality: 0.9,
  warningMegapixels: false,
  isBusy: false,
  busyLabel: null,
  error: null,
  contentEpoch: 0,

  loadFile: async (file) => {
    set({ isBusy: true, busyLabel: 'loading', error: null })
    try {
      const decoded = await decodeImage(file)
      const session = sessionFromDecoded(decoded)
      const prev = get()
      // history clones share objectUrl with source/working — release by url once
      releaseSessions([...prev.history, prev.working, prev.source])

      const mp =
        (session.meta.width * session.meta.height) / 1_000_000 > 12

      set({
        source: session,
        working: session,
        history: [],
        exportFormat: mimeToOutputFormat(session.meta.type),
        warningMegapixels: mp,
        isBusy: false,
        busyLabel: null,
        contentEpoch: prev.contentEpoch + 1,
      })
    } catch {
      set({
        isBusy: false,
        busyLabel: null,
        error: 'LOAD_FAILED',
      })
    }
  },

  setActiveTool: (tool) => set({ activeTool: tool }),
  setFillMode: (mode) => set({ fillMode: mode }),
  setFillColor: (color) => set({ fillColor: color }),
  setExportFormat: (format) => set({ exportFormat: format }),
  setExportQuality: (q) => set({ exportQuality: q }),
  setBusy: (busy, label = null) => set({ isBusy: busy, busyLabel: label }),
  setError: (error) => set({ error }),

  applyCanvas: async (canvas, nameSuffix = 'edited') => {
    const { working, history, source } = get()
    if (!working) return
    set({ isBusy: true, busyLabel: 'applying' })
    try {
      const base =
        working.meta.name.replace(/\.[^.]+$/, '') || source?.meta.name || 'image'
      const next = await canvasToSession(
        canvas,
        `${base}-${nameSuffix}.png`,
        'image/png',
      )
      const newHistory = pushHistory(history, working, source)
      set({
        working: next,
        history: newHistory,
        isBusy: false,
        busyLabel: null,
        contentEpoch: get().contentEpoch + 1,
      })
    } catch {
      set({ isBusy: false, busyLabel: null, error: 'APPLY_FAILED' })
    }
  },

  applyBlob: async (blob, nameSuffix = 'edited', mime) => {
    const { working, history, source } = get()
    if (!working) return
    set({ isBusy: true, busyLabel: 'applying' })
    try {
      const type = mime || blob.type || 'image/png'
      const bitmap = await createImageBitmap(blob)
      const objectUrl = URL.createObjectURL(blob)
      const base =
        working.meta.name.replace(/\.[^.]+$/, '') || source?.meta.name || 'image'
      const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'png'
      const next: SessionImage = {
        bitmap,
        objectUrl,
        meta: {
          id: crypto.randomUUID(),
          name: `${base}-${nameSuffix}.${ext}`,
          type,
          byteLength: blob.size,
          width: bitmap.width,
          height: bitmap.height,
        },
      }
      const newHistory = pushHistory(history, working, source)
      set({
        working: next,
        history: newHistory,
        isBusy: false,
        busyLabel: null,
        contentEpoch: get().contentEpoch + 1,
      })
    } catch {
      set({ isBusy: false, busyLabel: null, error: 'APPLY_FAILED' })
    }
  },

  undo: () => {
    const { history, working, source, contentEpoch } = get()
    if (history.length === 0) return
    const prev = history[history.length - 1]!
    const rest = history.slice(0, -1)
    // Drop current working only if its url is no longer referenced
    if (working && !isUrlStillUsed(working.objectUrl, source, prev, rest)) {
      releaseSession(working)
    }
    set({ working: prev, history: rest, contentEpoch: contentEpoch + 1 })
  },

  resetToSource: () => {
    const { source, working, history, contentEpoch } = get()
    if (!source) return
    // Keep source's objectUrl/bitmap alive — history may hold clones that share them
    releaseSessions([...history, working], [source.objectUrl])
    set({ working: source, history: [], contentEpoch: contentEpoch + 1 })
  },

  clear: () => {
    const { source, working, history, contentEpoch } = get()
    releaseSessions([...history, working, source])
    // also use releaseDecoded shape
    releaseDecoded(null)
    set({
      source: null,
      working: null,
      history: [],
      error: null,
      warningMegapixels: false,
      contentEpoch: contentEpoch + 1,
    })
  },
}))

export function getCurrentImage(): SessionImage | null {
  return useImageSession.getState().working
}
