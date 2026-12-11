import { describe, expect, it } from 'vitest'
import { composite, maskFromCutout, paintStroke } from './brush'

describe('paintStroke', () => {
  it('erases along the stroke with a soft rim, leaving the rest', () => {
    const m = new Uint8ClampedArray(40 * 40).fill(255)
    const r = paintStroke(m, 40, 40, { x: 10, y: 20 }, { x: 30, y: 20 }, 4, 'erase')!
    expect(m[20 * 40 + 20]).toBe(0) // on the line
    expect(m[20 * 40 + 5]).toBe(255) // before its start
    expect(m[5 * 40 + 20]).toBe(255) // far above
    const rim = m[23 * 40 + 20] // 3.5px from the line: soft
    expect(rim).toBeGreaterThan(0)
    expect(rim).toBeLessThan(255)
    expect(r.x).toBeLessThanOrEqual(6)
    expect(r.x + r.w).toBeGreaterThanOrEqual(34)
  })

  it('restores, never lowering what is already kept', () => {
    const m = new Uint8ClampedArray(20 * 20)
    m[0] = 255
    paintStroke(m, 20, 20, { x: 10, y: 10 }, { x: 10, y: 10 }, 3, 'restore')
    expect(m[10 * 20 + 10]).toBe(255)
    expect(m[0]).toBe(255)
    expect(m[19 * 20 + 19]).toBe(0)
  })

  it('clips to the image', () => {
    const m = new Uint8ClampedArray(10 * 10).fill(255)
    expect(paintStroke(m, 10, 10, { x: -50, y: -50 }, { x: -40, y: -40 }, 3, 'erase')).toBeNull()
    paintStroke(m, 10, 10, { x: 0, y: 0 }, { x: 0, y: 0 }, 3, 'erase')
    expect(m[0]).toBe(0)
  })
})

describe('maskFromCutout', () => {
  it('puts the cutout alpha back where it came from', () => {
    // 2×2 cutout, fully opaque, placed at the centre half of a 8×8 image
    const cut = new Uint8ClampedArray(2 * 2 * 4).fill(255)
    const m = maskFromCutout(cut, 2, 2, { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, 8, 8)
    expect(m[4 * 8 + 4]).toBe(255)
    expect(m[2 * 8 + 2]).toBe(255)
    expect(m[1 * 8 + 1]).toBe(0)
    expect(m[6 * 8 + 6]).toBe(0)
  })
})

describe('composite', () => {
  it('shows kept pixels as is and removed ones faintly', () => {
    const photo = new Uint8ClampedArray([200, 0, 0, 255, 200, 0, 0, 255])
    const mask = new Uint8ClampedArray([255, 0])
    const out = new Uint8ClampedArray(8)
    composite(out, photo, mask, 2, { x: 0, y: 0, w: 2, h: 1 })
    expect([...out.slice(0, 4)]).toEqual([200, 0, 0, 255])
    expect(out[4]).toBeLessThan(220) // mostly checkerboard grey, faint red
    expect(out[5]).toBeGreaterThan(100)
  })
})
