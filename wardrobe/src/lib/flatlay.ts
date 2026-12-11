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

/** Frame height / width (4:5) */
const FRAME_H = 1.25

/**
 * How wide each kind of piece is laid flat, relative to a shirt with its
 * sleeves. Sizing by width (height then follows the photo) keeps real
 * proportions: shorts come out shorter than trousers, and a shirt photographed
 * on a hanger doesn't shrink because the hanger makes it tall.
 */
export const LAID_WIDTH: Record<Category, number> = {
  top: 1,
  outerwear: 1.08,
  dress: 0.92,
  bottom: 0.74,
  shoes: 0.52,
  bag: 0.6,
  accessory: 0.42,
}

const SIDE: Category[] = ['accessory', 'bag']
const DEFAULT_ASPECT = 1.2

/**
 * Arranges pieces like a flat-lay photo: clothes stacked in a column the way
 * they're worn, accessory and bag set off to the right, everything at true
 * relative size, then scaled together to fill the 4:5 frame.
 * `aspect` is each image's height / width (from the photo), when known.
 */
export function flatLay(pieces: { id: string; category: Category }[], aspect: Record<string, number> = {}): FlatLaySlot[] {
  const a = (id: string) => aspect[id] || DEFAULT_ASPECT
  const main = pieces.filter((p) => !SIDE.includes(p.category))
  const side = pieces.filter((p) => SIDE.includes(p.category))

  // Outerwear and a top share one row, side by side
  const rows: { id: string; category: Category }[][] = []
  for (const p of main) {
    const prev = rows[rows.length - 1]
    const pairable = (c: Category) => c === 'top' || c === 'outerwear'
    if (prev && prev.length === 1 && pairable(prev[0].category) && pairable(p.category) && prev[0].category !== p.category)
      prev.push(p)
    else rows.push([p])
  }

  // Lay out in "shirt widths", then fit to the frame
  type Box = { id: string; x: number; y: number; w: number; h: number; z: number }
  const boxes: Box[] = []
  let y = 0
  let columnW = 0
  rows.forEach((row, i) => {
    const sizes = row.map((p) => {
      const w = LAID_WIDTH[p.category]
      return { p, w, h: w * a(p.id) }
    })
    const rowH = Math.max(...sizes.map((s) => s.h))
    const rowW = sizes.reduce((t, s) => t + s.w, 0) * (row.length > 1 ? 0.8 : 1)
    columnW = Math.max(columnW, rowW)
    // Each row tucks a little under the one above, like a top falling over a waistband
    if (i > 0) y -= Math.min(rowH, boxes[boxes.length - 1].h) * 0.1
    sizes.forEach((s, j) => {
      // Paired pieces overlap a little and sit flush with the row's edges
      const dx = row.length > 1 ? (j === 0 ? -1 : 1) * (rowW / 2 - s.w / 2) : 0
      boxes.push({ id: s.p.id, x: dx, y: y + rowH / 2, w: s.w, h: s.h, z: rows.length - i + (j === 0 ? 0.5 : 0) })
    })
    y += rowH
  })
  const columnH = y

  // Side pieces: accessory up by the head, bag at hand height, in their own column
  const sideW = side.length ? Math.max(...side.map((p) => LAID_WIDTH[p.category])) : 0
  const gap = side.length ? 0.12 : 0
  const totalW = columnW + gap + sideW

  // Scale everything together to fill the frame with a margin
  const k = Math.min(0.92 / (totalW || 1), (0.92 * FRAME_H) / (columnH || 1))
  const left = (1 - totalW * k) / 2
  const top = (FRAME_H - columnH * k) / 2
  const cx = left + (columnW * k) / 2

  const slots: FlatLaySlot[] = boxes.map((b) => ({
    itemId: b.id,
    x: cx + b.x * k,
    y: (top + b.y * k) / FRAME_H,
    w: b.w * k,
    h: (b.h * k) / FRAME_H,
    z: b.z,
  }))

  const sideX = left + (columnW + gap + sideW / 2) * k
  for (const p of side) {
    const w = LAID_WIDTH[p.category] * k
    const h = (w * a(p.id)) / FRAME_H
    const isBag = p.category === 'bag'
    const yc = isBag ? 0.56 : Math.max(h / 2 + 0.04, 0.16)
    slots.push({ itemId: p.id, x: Math.min(sideX, 1 - w / 2), y: yc, w, h, z: 10 })
  }
  return slots
}
