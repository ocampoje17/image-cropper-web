import type { GpuBackendKind } from '@/lib/lut/types'

export async function detectGpuBackend(): Promise<GpuBackendKind> {
  if (typeof navigator !== 'undefined' && navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter()
      if (adapter) {
        const device = await adapter.requestDevice()
        device.destroy()
        return 'webgpu'
      }
    } catch {
      // fall through
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas')
      const gl =
        c.getContext('webgl2', {
          premultipliedAlpha: false,
          preserveDrawingBuffer: true,
        }) ?? null
      if (gl) {
        // 3D textures are core in WebGL2
        return 'webgl2'
      }
    } catch {
      // fall through
    }
  }

  return 'cpu'
}
