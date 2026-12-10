import { describe, expect, it } from 'vitest'
import { colorName, extractColors, hexToRgb, nearestNamed } from './color'
import { coverage, maskBounds, normalize, refineAlpha } from './mask'

function pixels(fills: { rgb: [number, number, number]; n: number; a?: number }[]) {
  const total = fills.reduce((s, f) => s + f.n, 0)
  const out = new Uint8ClampedArray(total * 4)
  let i = 0
  for (const f of fills) {
    for (let j = 0; j < f.n; j++, i++) {
      out.set([...f.rgb, f.a ?? 255], i * 4)
    }
  }
  return out
}

describe('nearestNamed', () => {
  it.each([
    [[10, 10, 12], 'Black'],
    [[250, 250, 248], 'White'],
    [[128, 128, 130], 'Gray'],
    [[25, 35, 75], 'Navy'],
    [[200, 30, 35], 'Red'],
    [[100, 20, 40], 'Burgundy'],
    [[60, 140, 70], 'Green'],
    [[215, 195, 160], 'Beige'],
    [[75, 105, 140], 'Denim'],
  ] as const)('%j → %s', (rgb, name) => {
    expect(nearestNamed([...rgb]).name).toBe(name)
  })
})

describe('extractColors', () => {
  it('returns the dominant color first and drops minor ones', () => {
    const rgba = pixels([
      { rgb: [25, 35, 75], n: 7000 }, // navy body
      { rgb: [245, 245, 245], n: 2500 }, // white stripes
      { rgb: [200, 30, 35], n: 300 }, // tiny red logo (3%)
    ])
    const colors = extractColors(rgba).map(colorName)
    expect(colors).toEqual(['Navy', 'White'])
  })

  it('ignores transparent background pixels', () => {
    const rgba = pixels([
      { rgb: [0, 200, 0], n: 9000, a: 0 },
      { rgb: [200, 30, 35], n: 1000 },
    ])
    expect(extractColors(rgba).map(colorName)).toEqual(['Red'])
  })

  it('returns nothing for a fully transparent image', () => {
    expect(extractColors(pixels([{ rgb: [1, 2, 3], n: 100, a: 0 }]))).toEqual([])
  })

  it('round-trips palette hexes through colorName', () => {
    expect(colorName('#1f2a4a')).toBe('Navy')
    expect(hexToRgb('#ff0080')).toEqual([255, 0, 128])
  })
})

describe('mask helpers', () => {
  it('normalizes to 0–1', () => {
    expect([...normalize(new Float32Array([2, 4, 6]))]).toEqual([0, 0.5, 1])
  })

  it('refineAlpha clamps the tails', () => {
    expect(refineAlpha(0.05)).toBe(0)
    expect(refineAlpha(0.9)).toBe(1)
    expect(refineAlpha(0.43)).toBeGreaterThan(0.3)
  })

  it('finds bounds and coverage', () => {
    const m = new Float32Array(16) // 4×4
    m[1 * 4 + 1] = 1
    m[2 * 4 + 2] = 1
    expect(maskBounds(m, 4, 4)).toEqual({ x: 1, y: 1, w: 2, h: 2 })
    expect(coverage(m)).toBe(2 / 16)
    expect(maskBounds(new Float32Array(16), 4, 4)).toBeNull()
  })
})
