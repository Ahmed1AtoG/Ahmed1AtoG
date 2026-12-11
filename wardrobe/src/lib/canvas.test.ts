import { describe, expect, it } from 'vitest'
import type { CanvasLayer } from '../data/types'
import { BASE_WIDTH, drag, layersFromFlatLay, MAX_SCALE, newLayer, normalizeAngle, pinch, placeNew, restack } from './canvas'

const L = (p: Partial<CanvasLayer> = {}): CanvasLayer => ({ itemId: 'a', x: 0.5, y: 0.5, scale: 1, rotation: 0, z: 0, ...p })
const size = { w: 400, h: 500 }

describe('canvas gestures', () => {
  it('drags by finger travel in canvas fractions', () => {
    const l = drag(L(), { x: 100, y: 100 }, { x: 140, y: 50 }, size)
    expect(l.x).toBeCloseTo(0.6)
    expect(l.y).toBeCloseTo(0.4)
  })

  it('keeps pieces on the canvas', () => {
    const l = drag(L(), { x: 0, y: 0 }, { x: 9999, y: -9999 }, size)
    expect([l.x, l.y]).toEqual([1, 0])
  })

  it('pinch scales with finger spread and turns with their angle', () => {
    const l = pinch(L(), { x: 100, y: 250 }, { x: 300, y: 250 }, { x: 200, y: 50 }, { x: 200, y: 450 }, size)
    expect(l.scale).toBeCloseTo(2)
    expect(l.rotation).toBeCloseTo(90)
    expect(l.x).toBeCloseTo(0.5)
  })

  it('caps the scale', () => {
    const l = pinch(L(), { x: 199, y: 250 }, { x: 201, y: 250 }, { x: 0, y: 250 }, { x: 400, y: 250 }, size)
    expect(l.scale).toBe(MAX_SCALE)
  })

  it('wraps angles into -180..180', () => {
    expect(normalizeAngle(190)).toBe(-170)
    expect(normalizeAngle(-190)).toBe(170)
    expect(normalizeAngle(360)).toBe(0)
  })
})

describe('canvas layers', () => {
  const stack = [L({ itemId: 'a', z: 0 }), L({ itemId: 'b', z: 5 }), L({ itemId: 'c', z: 9 })]

  it('moves a piece one step up or down', () => {
    const up = restack(stack, 'a', 1)
    expect(up.find((l) => l.itemId === 'a')!.z).toBe(1)
    expect(up.find((l) => l.itemId === 'b')!.z).toBe(0)
    expect(restack(stack, 'c', 1).find((l) => l.itemId === 'c')!.z).toBe(2) // already on top
  })

  it('adds new pieces on top, where they are worn', () => {
    expect(newLayer(stack, 'd').z).toBe(10)
    const shoe = newLayer([], 's', 1, 'shoes')
    const top = newLayer([], 't', 1, 'top')
    expect(shoe.y).toBeGreaterThan(top.y)
  })

  it('sets a second piece of the same kind beside the first, not on it', () => {
    const first = newLayer([], 't1', 1, 'top')
    const second = newLayer([first], 't2', 1, 'top')
    expect(Math.abs(second.x - first.x)).toBeGreaterThan(0.1)
  })

  it('places tapped-in pieces as a fitted outfit, beside a duplicate kind', () => {
    const aspect = { t: 1.1, b: 2.4, s: 0.5, t2: 1.1 }
    const t = placeNew([], [], { id: 't', category: 'top' }, aspect)
    const b = placeNew([t], [{ id: 't', category: 'top' }], { id: 'b', category: 'bottom' }, aspect)
    expect(b.y).toBeGreaterThan(t.y)
    expect(b.z).toBeGreaterThan(t.z)
    // a long pair of jeans still fits on the board: bottom edge inside the frame
    const h = BASE_WIDTH * b.scale * aspect.b * 0.8 // height as a fraction of the 4:5 frame (1.25 widths tall)
    expect(b.y + h / 2).toBeLessThanOrEqual(1.001)
    const t2 = placeNew([t, b], [{ id: 't', category: 'top' }, { id: 'b', category: 'bottom' }], { id: 't2', category: 'top' }, aspect)
    expect(Math.hypot(t2.x - t.x, t2.y - t.y)).toBeGreaterThan(0.08)
  })

  it('fits flat-lay pieces inside their boxes', () => {
    const [tall] = layersFromFlatLay([{ itemId: 'dress', x: 0.5, y: 0.5, w: 0.7, h: 0.4, z: 1 }], { dress: 2 })
    // 0.4 of the height is 0.4 / 0.8 = 0.5 widths; a 2:1 image fits at 0.25 wide
    expect(tall.scale * BASE_WIDTH).toBeCloseTo(0.25)
    const [wide] = layersFromFlatLay([{ itemId: 'shoe', x: 0.5, y: 0.5, w: 0.4, h: 0.4, z: 1 }], { shoe: 0.5 })
    expect(wide.scale * BASE_WIDTH).toBeCloseTo(0.4)
  })
})
