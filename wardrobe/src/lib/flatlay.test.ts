import { describe, expect, it } from 'vitest'
import { flatLay } from './flatlay'

const find = (s: ReturnType<typeof flatLay>, id: string) => s.find((x) => x.itemId === id)!

describe('flatLay', () => {
  it('stacks top, bottom and shoes from top to bottom, top over waistband', () => {
    const s = flatLay([
      { id: 't', category: 'top' },
      { id: 'b', category: 'bottom' },
      { id: 's', category: 'shoes' },
    ])
    expect(find(s, 't').y).toBeLessThan(find(s, 'b').y)
    expect(find(s, 'b').y).toBeLessThan(find(s, 's').y)
    expect(find(s, 't').z).toBeGreaterThan(find(s, 'b').z)
  })

  it('keeps true proportions: shorts are narrower than a shirt and shorter than trousers', () => {
    // A tall shirt photo (on a hanger) with wide shorts: the case that used to blow the shorts up
    const withShorts = flatLay(
      [
        { id: 'shirt', category: 'top' },
        { id: 'shorts', category: 'bottom' },
      ],
      { shirt: 1.5, shorts: 0.95 },
    )
    expect(find(withShorts, 'shorts').w).toBeLessThan(find(withShorts, 'shirt').w)
    expect(find(withShorts, 'shorts').h).toBeLessThan(find(withShorts, 'shirt').h)

    const withTrousers = flatLay(
      [
        { id: 'shirt', category: 'top' },
        { id: 'jeans', category: 'bottom' },
      ],
      { shirt: 1.5, jeans: 2.4 },
    )
    const ratio = (s: typeof withShorts, id: string) => s.find((x) => x.itemId === id)!.w / find(s, 'shirt').w
    // Same relative width whatever the photo's shape: sizes don't depend on the slot
    expect(ratio(withTrousers, 'jeans')).toBeCloseTo(ratio(withShorts, 'shorts'))
  })

  it('boxes match each photo shape, so nothing is squeezed', () => {
    const s = flatLay([{ id: 'd', category: 'dress' }], { d: 2 })
    // h is a fraction of the 1.25-tall frame
    expect((find(s, 'd').h * 1.25) / find(s, 'd').w).toBeCloseTo(2)
  })

  it('keeps every box inside the frame', () => {
    const pieces = [
      { id: 'a', category: 'accessory' as const },
      { id: 'o', category: 'outerwear' as const },
      { id: 't', category: 'top' as const },
      { id: 'b', category: 'bottom' as const },
      { id: 's', category: 'shoes' as const },
      { id: 'g', category: 'bag' as const },
    ]
    const shapes: Record<string, number>[] = [{}, { b: 3, t: 1.6, o: 1.4 }, { b: 0.6, s: 0.4 }]
    for (const aspect of shapes) {
      for (const b of flatLay(pieces, aspect)) {
        expect(b.x - b.w / 2).toBeGreaterThanOrEqual(-0.001)
        expect(b.x + b.w / 2).toBeLessThanOrEqual(1.001)
        expect(b.y - b.h / 2).toBeGreaterThanOrEqual(-0.001)
        expect(b.y + b.h / 2).toBeLessThanOrEqual(1.001)
      }
    }
  })

  it('puts outerwear and a top side by side, and side pieces to the right', () => {
    const s = flatLay([
      { id: 'o', category: 'outerwear' },
      { id: 't', category: 'top' },
      { id: 'g', category: 'bag' },
    ])
    expect(find(s, 'o').y).toBeCloseTo(find(s, 't').y)
    expect(find(s, 'o').x).not.toBeCloseTo(find(s, 't').x)
    expect(find(s, 'g').x).toBeGreaterThan(find(s, 'o').x)
  })
})
