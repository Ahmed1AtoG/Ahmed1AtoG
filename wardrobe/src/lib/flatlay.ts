import type { Category } from '../data/types'

/** A piece's box in an outfit flat-lay, as fractions of the frame (center x/y, width, height). */
export interface FlatLaySlot {
  itemId: string
  x: number
  y: number
  w: number
  h: number
  z: number
}

/** How much height each kind of piece gets in the main column. */
const HEIGHT: Partial<Record<Category, number>> = { outerwear: 1.1, top: 1, dress: 1.8, bottom: 1.35, shoes: 0.5 }
const SIDE: Category[] = ['accessory', 'bag']

/**
 * Arranges pieces like a flat-lay photo: clothes stacked in a column the way
 * they're worn, accessory and bag set off to the right. Rows overlap slightly
 * so the look reads as one outfit rather than a list. Frames are 4:5.
 */
export function flatLay(pieces: { id: string; category: Category }[]): FlatLaySlot[] {
  const main = pieces.filter((p) => !SIDE.includes(p.category))
  const side = pieces.filter((p) => SIDE.includes(p.category))
  const cx = side.length ? 0.4 : 0.5
  const slots: FlatLaySlot[] = []

  // Outerwear and a top share one row, side by side
  const rows: { id: string; category: Category }[][] = []
  for (const p of main) {
    const prev = rows[rows.length - 1]
    const pairable = (c: Category) => c === 'top' || c === 'outerwear'
    if (prev && prev.length === 1 && pairable(prev[0].category) && pairable(p.category) && prev[0].category !== p.category)
      prev.push(p)
    else rows.push([p])
  }

  const weights = rows.map((r) => Math.max(...r.map((p) => HEIGHT[p.category] ?? 1)))
  const total = weights.reduce((a, b) => a + b, 0)
  const top = 0.05
  const span = 0.9
  let y = top
  rows.forEach((row, i) => {
    const h = (weights[i] / total) * span
    const overlap = rows.length > 1 ? 1.14 : 1
    const isShoes = row[0].category === 'shoes'
    row.forEach((p, j) => {
      const w = row.length === 2 ? 0.44 : isShoes ? 0.42 : side.length ? 0.62 : 0.7
      const x = row.length === 2 ? cx + (j === 0 ? -0.17 : 0.17) : cx
      // Upper pieces sit above lower ones, the way a top falls over a waistband
      slots.push({ itemId: p.id, x, y: y + h / 2, w, h: Math.min(h * overlap, 0.95), z: rows.length - i + (j === 0 ? 0.5 : 0) })
    })
    y += h
  })

  // An accessory sits up by the head, a bag at hand height
  for (const p of side) {
    const isBag = p.category === 'bag'
    slots.push({ itemId: p.id, x: 0.82, y: isBag ? 0.56 : 0.2, w: 0.3, h: isBag ? 0.24 : 0.2, z: 10 })
  }
  return slots
}
