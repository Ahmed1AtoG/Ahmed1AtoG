/**
 * Dominant-color extraction and fashion color naming.
 * Pure functions over RGBA pixel buffers, so they run in tests and workers.
 */

export interface NamedColor {
  name: string
  hex: string
}

/** Fashion-oriented palette. Detected colors snap to these, so filters stay simple. */
export const PALETTE: NamedColor[] = [
  { name: 'Black', hex: '#1c1c1e' },
  { name: 'Gray', hex: '#8e8e93' },
  { name: 'White', hex: '#f5f5f2' },
  { name: 'Beige', hex: '#d9c4a3' },
  { name: 'Brown', hex: '#7a5230' },
  { name: 'Navy', hex: '#1f2a4a' },
  { name: 'Blue', hex: '#2f6fd6' },
  { name: 'Denim', hex: '#4b6a8e' },
  { name: 'Light Blue', hex: '#9cc4ea' },
  { name: 'Green', hex: '#3a8a4a' },
  { name: 'Olive', hex: '#6b6b30' },
  { name: 'Yellow', hex: '#f2c94c' },
  { name: 'Orange', hex: '#ef7d32' },
  { name: 'Red', hex: '#d0312d' },
  { name: 'Burgundy', hex: '#6d1a2a' },
  { name: 'Pink', hex: '#f2a7c3' },
  { name: 'Purple', hex: '#7e57c2' },
]

type RGB = [number, number, number]
type Lab = [number, number, number]

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}

/** sRGB (0–255) → CIELAB (D65). Lab distances roughly match perceived difference. */
export function rgbToLab([r, g, b]: RGB): Lab {
  const lin = (c: number) => {
    c /= 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const R = lin(r), G = lin(g), B = lin(b)
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x), fy = f(y), fz = f(z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

const dist2 = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

const PALETTE_LAB = PALETTE.map((c) => ({ ...c, lab: rgbToLab(hexToRgb(c.hex)) }))
const NEUTRALS = new Set(['Black', 'Gray', 'White'])

/** Snap any color to the nearest palette entry. Near-neutral colors use lightness only. */
export function nearestNamed(rgb: RGB): NamedColor {
  const lab = rgbToLab(rgb)
  const chroma = Math.hypot(lab[1], lab[2])
  if (chroma < 9) {
    const name = lab[0] < 28 ? 'Black' : lab[0] > 86 ? 'White' : 'Gray'
    return PALETTE.find((c) => c.name === name)!
  }
  let best = PALETTE_LAB[0]
  let bestD = Infinity
  for (const c of PALETTE_LAB) {
    if (NEUTRALS.has(c.name)) continue
    const d = dist2(lab, c.lab)
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return { name: best.name, hex: best.hex }
}

export function colorName(hex: string): string {
  return PALETTE.find((c) => c.hex === hex)?.name ?? nearestNamed(hexToRgb(hex)).name
}

/**
 * Dominant colors of the opaque pixels, snapped to the palette.
 * k-means in Lab space on a pixel sample → clusters merged by palette name →
 * colors covering at least `minShare` of the garment, most dominant first.
 */
export function extractColors(
  rgba: Uint8ClampedArray,
  { k = 5, maxColors = 3, minShare = 0.12, minAlpha = 200, maxSamples = 12000 } = {},
): string[] {
  const total = rgba.length / 4
  const step = Math.max(1, Math.floor(total / maxSamples))
  const samples: Lab[] = []
  const rgbs: RGB[] = []
  for (let i = 0; i < total; i += step) {
    const o = i * 4
    if (rgba[o + 3] < minAlpha) continue
    const rgb: RGB = [rgba[o], rgba[o + 1], rgba[o + 2]]
    rgbs.push(rgb)
    samples.push(rgbToLab(rgb))
  }
  if (samples.length === 0) return []

  // Deterministic k-means++-ish seeding: spread seeds by farthest-point
  const centers: Lab[] = [samples[Math.floor(samples.length / 2)]]
  while (centers.length < Math.min(k, samples.length)) {
    let far = 0
    let farD = -1
    for (let i = 0; i < samples.length; i += 7) {
      const d = Math.min(...centers.map((c) => dist2(samples[i], c)))
      if (d > farD) {
        farD = d
        far = i
      }
    }
    if (farD <= 0) break
    centers.push(samples[far])
  }

  const assign = new Int32Array(samples.length)
  for (let iter = 0; iter < 10; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    for (let i = 0; i < samples.length; i++) {
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < centers.length; c++) {
        const d = dist2(samples[i], centers[c])
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      assign[i] = best
      const s = sums[best]
      s[0] += samples[i][0]
      s[1] += samples[i][1]
      s[2] += samples[i][2]
      s[3]++
    }
    centers.forEach((_, c) => {
      const s = sums[c]
      if (s[3]) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]
    })
  }

  // Average RGB per cluster, then snap and merge by palette color
  const acc = centers.map(() => [0, 0, 0, 0])
  for (let i = 0; i < samples.length; i++) {
    const a = acc[assign[i]]
    a[0] += rgbs[i][0]
    a[1] += rgbs[i][1]
    a[2] += rgbs[i][2]
    a[3]++
  }
  const share = new Map<string, number>()
  for (const a of acc) {
    if (!a[3]) continue
    const named = nearestNamed([a[0] / a[3], a[1] / a[3], a[2] / a[3]])
    share.set(named.hex, (share.get(named.hex) ?? 0) + a[3] / samples.length)
  }
  return [...share.entries()]
    .filter(([, s]) => s >= minShare)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxColors)
    .map(([hex]) => hex)
}
