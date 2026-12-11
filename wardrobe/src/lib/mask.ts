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

/**
 * Removes stray blobs the model picked up (a shadow, a bit of floor pattern):
 * any connected region much smaller than the largest one is cleared. Regions
 * of a similar size survive, so a pair of shoes stays a pair.
 * Mutates and returns `alpha`.
 */
export function removeSpecks(alpha: Float32Array, width: number, height: number, minShare = 0.04): Float32Array {
  const n = width * height
  const label = new Int32Array(n).fill(-1)
  const sizes: number[] = []
  const stack = new Int32Array(n)
  for (let start = 0; start < n; start++) {
    if (label[start] !== -1 || alpha[start] < 0.5) continue
    const id = sizes.length
    let top = 0
    let size = 0
    stack[top++] = start
    label[start] = id
    while (top) {
      const i = stack[--top]
      size++
      const x = i % width
      const nb = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]
      for (const j of nb) {
        if (j >= 0 && j < n && label[j] === -1 && alpha[j] >= 0.5) {
          label[j] = id
          stack[top++] = j
        }
      }
    }
    sizes.push(size)
  }
  if (sizes.length < 2) return alpha
  const keepMin = Math.max(...sizes) * minShare
  // Soft edge pixels belong to the nearest solid region within a few pixels; spread labels outward
  const R = 3
  for (let pass = 0; pass < R; pass++) {
    const next = label.slice()
    for (let i = 0; i < n; i++) {
      if (label[i] !== -1 || alpha[i] <= 0) continue
      const x = i % width
      const nb = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]
      for (const j of nb) if (j >= 0 && j < n && label[j] !== -1) next[i] = label[j]
    }
    label.set(next)
  }
  for (let i = 0; i < n; i++) {
    const l = label[i]
    if (l === -1 ? alpha[i] < 0.5 : sizes[l] < keepMin) alpha[i] = 0
  }
  return alpha
}

/**
 * True when an image already has its background removed (e.g. iPhone's
 * "Copy Subject" or a cutout saved from another app): a good share of fully
 * transparent pixels, including the corners.
 */
export function isCutout(rgba: Uint8ClampedArray, width: number, height: number): boolean {
  const a = (x: number, y: number) => rgba[(y * width + x) * 4 + 3]
  const corners = [a(0, 0), a(width - 1, 0), a(0, height - 1), a(width - 1, height - 1)]
  if (corners.filter((v) => v < 8).length < 3) return false
  let clear = 0
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 8) clear++
  return clear / (width * height) > 0.05
}
