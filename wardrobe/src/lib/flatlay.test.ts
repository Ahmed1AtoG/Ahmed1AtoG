import { describe, expect, it } from 'vitest'
import { flatLay } from './flatlay'

describe('flatLay', () => {
  it('stacks top, bottom and shoes from top to bottom', () => {
    const s = flatLay([
      { id: 't', category: 'top' },
      { id: 'b', category: 'bottom' },
      { id: 's', category: 'shoes' },
    ])
    const y = (id: string) => s.find((x) => x.itemId === id)!.y
    expect(y('t')).toBeLessThan(y('b'))
    expect(y('b')).toBeLessThan(y('s'))
    // the top overlaps the waistband, so it draws above the bottom
    expect(s.find((x) => x.itemId === 't')!.z).toBeGreaterThan(s.find((x) => x.itemId === 'b')!.z)
  })

  it('keeps every box inside the frame', () => {
    const s = flatLay([
      { id: 'a', category: 'accessory' },
      { id: 'o', category: 'outerwear' },
      { id: 't', category: 'top' },
      { id: 'b', category: 'bottom' },
      { id: 's', category: 'shoes' },
      { id: 'g', category: 'bag' },
    ])
    for (const b of s) {
      expect(b.x - b.w / 2).toBeGreaterThanOrEqual(-0.001)
      expect(b.x + b.w / 2).toBeLessThanOrEqual(1.001)
      expect(b.y - b.h / 2).toBeGreaterThanOrEqual(-0.03)
      expect(b.y + b.h / 2).toBeLessThanOrEqual(1.03)
    }
  })

  it('puts outerwear and a top side by side, and side pieces to the right', () => {
    const s = flatLay([
      { id: 'o', category: 'outerwear' },
      { id: 't', category: 'top' },
      { id: 'g', category: 'bag' },
    ])
    const o = s.find((x) => x.itemId === 'o')!
    const t = s.find((x) => x.itemId === 't')!
    expect(o.y).toBeCloseTo(t.y)
    expect(o.x).not.toBeCloseTo(t.x)
    expect(s.find((x) => x.itemId === 'g')!.x).toBeGreaterThan(0.7)
  })
})
