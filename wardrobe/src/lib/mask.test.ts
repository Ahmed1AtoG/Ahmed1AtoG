import { describe, expect, it } from 'vitest'
import { isCutout, removeSpecks } from './mask'

function grid(w: number, h: number, fill: (x: number, y: number) => number) {
  const a = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = fill(x, y)
  return a
}

describe('removeSpecks', () => {
  it('clears small stray blobs but keeps the garment and its soft edge', () => {
    // garment 20×20 at (5,5) with a soft 1px rim; a 2×2 speck at (40,40)
    const a = grid(50, 50, (x, y) => {
      if (x >= 5 && x < 25 && y >= 5 && y < 25) return 1
      if (x >= 4 && x < 26 && y >= 4 && y < 26) return 0.3
      if (x >= 40 && x < 42 && y >= 40 && y < 42) return 1
      return 0
    })
    removeSpecks(a, 50, 50)
    expect(a[10 * 50 + 10]).toBe(1)
    expect(a[4 * 50 + 10]).toBeCloseTo(0.3) // rim kept
    expect(a[40 * 50 + 40]).toBe(0) // speck gone
  })

  it('keeps two similar-sized pieces (a pair of shoes)', () => {
    const a = grid(40, 20, (x, y) => ((x >= 2 && x < 15) || (x >= 22 && x < 36)) && y >= 5 && y < 15 ? 1 : 0)
    removeSpecks(a, 40, 20)
    expect(a[10 * 40 + 5]).toBe(1)
    expect(a[10 * 40 + 30]).toBe(1)
  })
})

describe('isCutout', () => {
  const img = (w: number, h: number, alpha: (x: number, y: number) => number) => {
    const d = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[(y * w + x) * 4 + 3] = alpha(x, y)
    return d
  }
  it('spots an image whose background is already transparent', () => {
    expect(isCutout(img(20, 20, (x, y) => (x > 5 && x < 15 && y > 5 && y < 15 ? 255 : 0)), 20, 20)).toBe(true)
  })
  it('treats an ordinary opaque photo as a photo', () => {
    expect(isCutout(img(20, 20, () => 255), 20, 20)).toBe(false)
  })
})
