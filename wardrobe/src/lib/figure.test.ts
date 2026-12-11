import { describe, expect, it } from 'vitest'
import type { Category } from '../data/types'
import { BASE_WIDTH } from './canvas'
import { dressFigure, FIGURE_BODY, figureLayer } from './figure'

const cats: Record<string, Category> = {
  shirt: 'top',
  shirt2: 'top',
  jeans: 'bottom',
  dress: 'dress',
  boots: 'shoes',
  coat: 'outerwear',
  bag: 'bag',
}
const of = (id: string) => cats[id]

function dress(ids: string[]) {
  let layers = dressFigure([], of, { id: ids[0], category: cats[ids[0]] }).layers
  for (const id of ids.slice(1)) layers = dressFigure(layers, of, { id, category: cats[id] }).layers
  return layers
}
const order = (layers: { itemId: string; z: number }[]) => [...layers].sort((a, b) => a.z - b.z).map((l) => l.itemId)

describe('figure', () => {
  it('is a closed outline', () => {
    expect(FIGURE_BODY.startsWith('M')).toBe(true)
    expect(FIGURE_BODY.endsWith('Z')).toBe(true)
  })

  it('hangs a top from the shoulders and stands shoes on the floor', () => {
    const top = figureLayer('shirt', 'top', 1)
    expect(top.x).toBe(0.5)
    expect(top.scale * BASE_WIDTH).toBeCloseTo(0.42)
    // Top edge at the shoulders (84 of 500), whatever the photo's shape
    const h = (0.42 * 400 * 1) / 500
    expect(top.y - h / 2).toBeCloseTo(84 / 500)
    const tall = figureLayer('shirt', 'top', 1.5)
    expect(tall.y - (0.42 * 400 * 1.5) / 500 / 2).toBeCloseTo(84 / 500)
    const shoes = figureLayer('boots', 'shoes', 0.6)
    expect(shoes.y + (92 * 0.6) / 500 / 2).toBeCloseTo(466 / 500)
  })

  it('layers pieces the way they are worn, whatever order they are added in', () => {
    expect(order(dress(['coat', 'shirt', 'boots', 'jeans', 'bag']))).toEqual(['jeans', 'boots', 'shirt', 'coat', 'bag'])
  })

  it('swaps a piece for another of its kind', () => {
    const r = dressFigure(dress(['shirt', 'jeans']), of, { id: 'shirt2', category: 'top' })
    expect(r.removed).toEqual(['shirt'])
    expect(order(r.layers)).toEqual(['jeans', 'shirt2'])
  })

  it('a dress replaces a top and bottom, and a top replaces a dress', () => {
    const r = dressFigure(dress(['shirt', 'jeans', 'coat']), of, { id: 'dress', category: 'dress' })
    expect(r.removed.sort()).toEqual(['jeans', 'shirt'])
    expect(order(r.layers)).toEqual(['dress', 'coat'])
    const back = dressFigure(r.layers, of, { id: 'shirt', category: 'top' })
    expect(back.removed).toEqual(['dress'])
  })

  it('keeps an order the user arranged by hand', () => {
    // Shirt tucked in: moved under the jeans by hand, and it stays there
    const tucked = dress(['shirt', 'jeans']).map((l) => ({ ...l, z: l.itemId === 'shirt' ? 0 : 1 }))
    const r = dressFigure(tucked, of, { id: 'boots', category: 'shoes' })
    expect(order(r.layers)).toEqual(['shirt', 'jeans', 'boots'])
  })
})
