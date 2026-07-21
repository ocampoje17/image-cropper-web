import { resolveLut } from './cache'
import {
  lutThumbCache,
  thumbCacheKey,
  THUMB_AMOUNT_KEY,
  THUMB_MAX_EDGE,
} from './thumb-cache'
import { gradeLutThumbBlob, type BaseThumb } from './thumb-grade'

const CONCURRENCY = 3

type Job = {
  key: string
  imageId: string
  lutId: string | null
  base: BaseThumb
  resolve: (url: string) => void
  reject: (err: unknown) => void
  priority: number
}

const inflight = new Map<string, Promise<string>>()
let queue: Job[] = []
let active = 0
let prioritySeq = 0

function pump() {
  while (active < CONCURRENCY && queue.length > 0) {
    // higher priority first
    queue.sort((a, b) => b.priority - a.priority)
    const job = queue.shift()!
    active++
    void runJob(job).finally(() => {
      active--
      pump()
    })
  }
}

async function runJob(job: Job) {
  try {
    const cached = lutThumbCache.get(job.key)
    if (cached) {
      job.resolve(cached)
      return
    }
    const lut =
      job.lutId && job.lutId !== 'none' && job.lutId !== 'identity'
        ? resolveLut(job.lutId)
        : null
    const blob = await gradeLutThumbBlob(job.base, lut, 1)
    const url = URL.createObjectURL(blob)
    lutThumbCache.set(job.key, url, job.imageId)
    job.resolve(url)
  } catch (err) {
    job.reject(err)
  }
}

/**
 * Request a graded list thumbnail. Returns blob URL (cached or newly graded).
 * `lutId` null = ungraded base (Original card).
 */
export function requestLutThumb(opts: {
  imageId: string
  lutId: string | null
  base: BaseThumb
  /** boost when card becomes visible */
  boost?: boolean
}): Promise<string> {
  const lutKey = opts.lutId ?? '__original__'
  const key = thumbCacheKey(
    opts.imageId,
    lutKey,
    THUMB_MAX_EDGE,
    THUMB_AMOUNT_KEY,
  )

  const hit = lutThumbCache.get(key)
  if (hit) return Promise.resolve(hit)

  const existing = inflight.get(key)
  if (existing) {
    if (opts.boost) {
      // bump priority of queued job with same key
      const q = queue.find((j) => j.key === key)
      if (q) q.priority = ++prioritySeq
    }
    return existing
  }

  const promise = new Promise<string>((resolve, reject) => {
    queue.push({
      key,
      imageId: opts.imageId,
      lutId: opts.lutId,
      base: opts.base,
      resolve,
      reject,
      priority: opts.boost ? ++prioritySeq : prioritySeq,
    })
    pump()
  }).finally(() => {
    inflight.delete(key)
  })

  inflight.set(key, promise)
  return promise
}

/** Cancel not-started jobs for keys no longer needed (optional). */
export function cancelQueuedThumbs(keepKeys: Set<string>) {
  queue = queue.filter((j) => keepKeys.has(j.key))
}

export function clearThumbQueueForImage(imageId: string) {
  queue = queue.filter((j) => j.imageId !== imageId)
  lutThumbCache.clearImage(imageId)
}

/** Test helpers */
export function _thumbQueueStats() {
  return { active, queued: queue.length, inflight: inflight.size }
}
