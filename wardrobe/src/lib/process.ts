import { remover, type Segmentation } from './bg/remover'
import { extractColors } from './color'
import { coverage, isCutout, maskBounds, normalize, refineAlpha, removeSpecks } from './mask'

export interface ProcessedPhoto {
  /** Original photo, downscaled JPEG */
  photo: Blob
  /** Transparent PNG cutout, cropped to the garment (null if removal failed/skipped) */
  cutout: Blob | null
  /** Detected palette colors, most dominant first */
  colors: string[]
  /** Why background removal didn't produce a cutout, if it didn't */
  warning: string | null
}

const PHOTO_MAX = 1600
const CUTOUT_MAX = 1024

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const
}

function fit(w: number, h: number, max: number) {
  const s = Math.min(1, max / Math.max(w, h))
  return [Math.round(w * s), Math.round(h * s)] as const
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Encoding failed'))), type, q))

/** Colors of the central region, used when there is no cutout to sample. */
function centerColors(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const data = ctx.getImageData(Math.round(w * 0.25), Math.round(h * 0.25), Math.round(w * 0.5), Math.round(h * 0.5))
  return extractColors(data.data)
}

export async function processPhoto(file: Blob, { removeBackground = true } = {}): Promise<ProcessedPhoto> {
  // createImageBitmap honors EXIF orientation, so phone photos come out upright
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const [pw, ph] = fit(bitmap.width, bitmap.height, PHOTO_MAX)
  const [photoCanvas, photoCtx] = canvas(pw, ph)
  photoCtx.imageSmoothingQuality = 'high'
  // A transparent PNG would turn black as a JPEG: lay it on white
  photoCtx.fillStyle = '#fff'
  photoCtx.fillRect(0, 0, pw, ph)
  photoCtx.drawImage(bitmap, 0, 0, pw, ph)
  const photo = await toBlob(photoCanvas, 'image/jpeg', 0.86)

  const [ww, wh] = fit(bitmap.width, bitmap.height, CUTOUT_MAX)
  const [work, workCtx] = canvas(ww, wh)
  workCtx.imageSmoothingQuality = 'high'
  workCtx.drawImage(bitmap, 0, 0, ww, wh)
  bitmap.close()

  // Already cut out (iPhone's "Copy Subject", or a PNG from another app): use it as is
  const pixels = workCtx.getImageData(0, 0, ww, wh)
  if (isCutout(pixels.data, ww, wh)) {
    const alpha = new Float32Array(ww * wh)
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels.data[i * 4 + 3] / 255
    return { photo, ...(await cropCutout(work, alpha, ww, wh)), warning: null }
  }

  if (!removeBackground) {
    return { photo, cutout: null, colors: centerColors(workCtx, ww, wh), warning: null }
  }

  let seg: Segmentation
  try {
    seg = await remover.segment(work)
  } catch (err) {
    console.error('Background removal failed', err)
    return {
      photo,
      cutout: null,
      colors: centerColors(workCtx, ww, wh),
      warning: "Background removal isn't available right now. The original photo was kept.",
    }
  }

  const mask = normalize(seg.mask)
  const size = seg.size
  const cov = coverage(mask)
  if (cov < 0.01 || cov > 0.97) {
    return {
      photo,
      cutout: null,
      colors: centerColors(workCtx, ww, wh),
      warning: "Couldn't find the clothing in this photo. Try a plain background with the piece centered.",
    }
  }

  // Scale the square mask to the working size with smooth interpolation
  const [mc, mctx] = canvas(size, size)
  const md = mctx.createImageData(size, size)
  for (let i = 0; i < mask.length; i++) {
    const v = Math.round(mask[i] * 255)
    md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = v
    md.data[i * 4 + 3] = 255
  }
  mctx.putImageData(md, 0, 0)
  const [, upCtx] = canvas(ww, wh)
  upCtx.imageSmoothingQuality = 'high'
  upCtx.drawImage(mc, 0, 0, ww, wh)
  const up = upCtx.getImageData(0, 0, ww, wh).data

  const alpha = new Float32Array(ww * wh)
  for (let i = 0; i < alpha.length; i++) alpha[i] = refineAlpha(up[i * 4] / 255)
  removeSpecks(alpha, ww, wh)
  return { photo, ...(await cropCutout(work, alpha, ww, wh)), warning: null }
}

/** Applies `alpha` to the image and crops to the garment with a little breathing room. */
async function cropCutout(work: HTMLCanvasElement, alpha: Float32Array, ww: number, wh: number) {
  const workCtx = work.getContext('2d', { willReadFrequently: true })!
  const img = workCtx.getImageData(0, 0, ww, wh)
  for (let i = 0; i < alpha.length; i++) img.data[i * 4 + 3] = Math.round(alpha[i] * 255)
  workCtx.putImageData(img, 0, 0)

  const box = maskBounds(alpha, ww, wh, 0.3)!
  const pad = Math.round(Math.max(box.w, box.h) * 0.04)
  const x = Math.max(0, box.x - pad)
  const y = Math.max(0, box.y - pad)
  const w = Math.min(ww - x, box.w + pad * 2)
  const h = Math.min(wh - y, box.h + pad * 2)
  const [out, outCtx] = canvas(w, h)
  outCtx.drawImage(work, x, y, w, h, 0, 0, w, h)
  const cutout = await toBlob(out, 'image/png')
  return { cutout, colors: extractColors(outCtx.getImageData(0, 0, w, h).data) }
}
