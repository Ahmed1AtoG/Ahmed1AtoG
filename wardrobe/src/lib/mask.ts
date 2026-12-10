/** Pure helpers for segmentation-mask post-processing. */

/** Min–max normalize to 0–1 (what U²-Net's raw sigmoid output needs). */
export function normalize(mask: Float32Array): Float32Array {
  let mi = Infinity
  let ma = -Infinity
  for (const v of mask) {
    if (v < mi) mi = v
    if (v > ma) ma = v
  }
  const range = ma - mi || 1
  return mask.map((v) => (v - mi) / range)
}

/**
 * Contrast curve that tightens the soft, low-res mask edge without making it
 * jagged: values under `lo` become fully transparent, above `hi` fully opaque,
 * with a smoothstep between.
 */
export function refineAlpha(v: number, lo = 0.12, hi = 0.75): number {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Bounding box of mask values above `threshold`, or null if the mask is empty. */
export function maskBounds(mask: ArrayLike<number>, width: number, height: number, threshold = 0.3): Box | null {
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x] > threshold) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return null
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/** Fraction of the mask that is foreground: used to detect a failed segmentation. */
export function coverage(mask: ArrayLike<number>, threshold = 0.5): number {
  let n = 0
  for (let i = 0; i < mask.length; i++) if (mask[i] > threshold) n++
  return n / mask.length
}
