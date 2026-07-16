import { useEffect, useRef, useCallback } from 'react'
import Cropper from 'cropperjs'

export interface CropperControls {
  setAspectRatio: (ratio: number) => void
  rotate: (deg: number) => void
  rotateTo: (deg: number) => void
  flipH: () => void
  flipV: () => void
  zoom: (ratio: number) => void
  reset: () => void
  getCroppedCanvas: (options?: Cropper.GetCroppedCanvasOptions) => HTMLCanvasElement | null
  getData: () => Cropper.Data | null
  getImageData: () => Cropper.ImageData | null
}

export function useCropper(
  imgRef: React.RefObject<HTMLImageElement | null>,
  enabled: boolean,
  imageKey: string | null,
) {
  const cropperRef = useRef<Cropper | null>(null)
  const scaleXRef = useRef(1)
  const scaleYRef = useRef(1)

  useEffect(() => {
    if (!enabled || !imgRef.current || !imageKey) {
      cropperRef.current?.destroy()
      cropperRef.current = null
      return
    }

    const img = imgRef.current
    scaleXRef.current = 1
    scaleYRef.current = 1

    // Destroy any previous instance bound to this img (React StrictMode / remount)
    const existing = (img as HTMLImageElement & { cropper?: Cropper }).cropper
    if (existing) {
      existing.destroy()
    }

    const cropper = new Cropper(img, {
      viewMode: 0, // allow crop box outside image (pad beyond)
      dragMode: 'move',
      autoCropArea: 0.85,
      responsive: true,
      background: true,
      checkOrientation: true,
      guides: true,
      center: true,
      highlight: true,
      cropBoxMovable: true,
      cropBoxResizable: true,
      toggleDragModeOnDblclick: true,
      // viewMode 0 + zoom out enables larger-than-image crops with fillColor pad
    })
    cropperRef.current = cropper

    return () => {
      cropper.destroy()
      cropperRef.current = null
    }
  }, [enabled, imageKey, imgRef])

  const controls: CropperControls = {
    setAspectRatio: useCallback((ratio: number) => {
      cropperRef.current?.setAspectRatio(ratio)
    }, []),
    rotate: useCallback((deg: number) => {
      cropperRef.current?.rotate(deg)
    }, []),
    rotateTo: useCallback((deg: number) => {
      cropperRef.current?.rotateTo(deg)
    }, []),
    flipH: useCallback(() => {
      scaleXRef.current *= -1
      cropperRef.current?.scaleX(scaleXRef.current)
    }, []),
    flipV: useCallback(() => {
      scaleYRef.current *= -1
      cropperRef.current?.scaleY(scaleYRef.current)
    }, []),
    zoom: useCallback((ratio: number) => {
      cropperRef.current?.zoom(ratio)
    }, []),
    reset: useCallback(() => {
      scaleXRef.current = 1
      scaleYRef.current = 1
      cropperRef.current?.reset()
    }, []),
    getCroppedCanvas: useCallback((options?: Cropper.GetCroppedCanvasOptions) => {
      return cropperRef.current?.getCroppedCanvas(options) ?? null
    }, []),
    getData: useCallback(() => cropperRef.current?.getData(true) ?? null, []),
    getImageData: useCallback(() => cropperRef.current?.getImageData() ?? null, []),
  }

  return { cropperRef, controls }
}
