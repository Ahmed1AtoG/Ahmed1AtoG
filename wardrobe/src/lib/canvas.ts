import type { CanvasLayer, Category } from '../data/types'
import { flatLay, type FlatLaySlot } from './flatlay'

/** A layer at scale 1 is this wide, as a fraction of the canvas width. Height follows the image. */
export const BASE_WIDTH = 0.42
export const MIN_SCALE = 0.2
export const MAX_SCALE = 3.2
/** The canvas frame is 4:5, like the outfit cards */
export const CANVAS_ASPECT = 4 / 5

export interface Point {
  x: number
  y: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Keeps a piece's center on the canvas and its size sensible. */
export function clampLayer(l: CanvasLayer): CanvasLayer {
  return { ...l, x: clamp(l.x, 0, 1), y: clamp(l.y, 0, 1), scale: clamp(l.scale, MIN_SCALE, MAX_SCALE) }
}

/** One finger: move by the finger's travel, converted to canvas fractions. */
export function drag(start: CanvasLayer, from: Point, to: Point, size: { w: number; h: number }): CanvasLayer {
  return clampLayer({ ...start, x: start.x + (to.x - from.x) / size.w, y: start.y + (to.y - from.y) / size.h })
}

/**
 * Two fingers: the piece follows the fingers' midpoint, scales with their
 * spread and turns with their angle, as in Photos.
 */
export function pinch(
  start: CanvasLayer,
  a0: Point,
  b0: Point,
  a1: Point,
  b1: Point,
  size: { w: number; h: number },
): CanvasLayer {
  const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1
  const d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y)
  const angle = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  let turn = angle(a1, b1) - angle(a0, b0)
  if (turn > 180) turn -= 360
  if (turn < -180) turn += 360
  const mid0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 }
  const mid1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 }
  return clampLayer({
    ...drag(start, mid0, mid1, size),
    scale: start.scale * (d1 / d0),
    rotation: normalizeAngle(start.rotation + turn),
  })
}

export const normalizeAngle = (deg: number) => {
  const a = ((deg % 360) + 540) % 360 - 180
  return Object.is(a, -0) ? 0 : a
}

/** z values become 0..n-1 in their current order. */
export function normalizeZ(layers: CanvasLayer[]): CanvasLayer[] {
  const order = [...layers].sort((a, b) => a.z - b.z).map((l) => l.itemId)
  return layers.map((l) => ({ ...l, z: order.indexOf(l.itemId) }))
}

/** Swap a piece with the one directly above (+1) or below (-1) it. */
export function restack(layers: CanvasLayer[], itemId: string, dir: 1 | -1): CanvasLayer[] {
  const norm = normalizeZ(layers)
  const me = norm.find((l) => l.itemId === itemId)
  if (!me) return layers
  const other = norm.find((l) => l.z === me.z + dir)
  if (!other) return norm
  return norm.map((l) => (l === me ? { ...l, z: other.z } : l === other ? { ...l, z: me.z } : l))
}

/**
 * Where a piece lands when added: its slot in a true-proportion flat-lay of
 * everything on the board plus the new piece, so tapping a top, bottom and
 * shoes builds a fitted outfit. Pieces already there aren't moved; if the
 * slot is occupied, the new piece is set beside it.
 */
export function placeNew(
  layers: CanvasLayer[],
  pieces: { id: string; category: Category }[],
  piece: { id: string; category: Category },
  aspect: Record<string, number>,
): CanvasLayer {
  const top = layers.reduce((m, l) => Math.max(m, l.z), -1)
  // Lay it out against a whole outfit (stand-ins for a missing top, bottom and
  // shoes), so the first piece added is life-size, not stretched to fill the board.
  const all = [...pieces, piece]
  const has = (c: Category) => all.some((p) => p.category === c || (c === 'top' && p.category === 'dress'))
  const standIns = (['top', 'bottom', 'shoes'] as Category[])
    .filter((c) => !has(c) && !(c === 'bottom' && has('dress')))
    .map((c) => ({ id: `__${c}`, category: c }))
  const slot = flatLay([...all, ...standIns], { __top: 1.1, __bottom: 1.6, __shoes: 0.55, ...aspect }).find(
    (s) => s.itemId === piece.id,
  )!
  const [fit] = layersFromFlatLay([slot], aspect)
  let x = fit.x
  for (let i = 0; i < 6 && layers.some((l) => Math.abs(l.x - x) < 0.08 && Math.abs(l.y - fit.y) < 0.08); i++)
    x = fit.x + (i % 2 ? -1 : 1) * 0.18 * Math.ceil((i + 1) / 2)
  return clampLayer({ ...fit, x, z: top + 1 })
}

/** Where each kind of piece lands when added: roughly where it's worn, bag and accessory to the side. */
const SPOT: Record<Category, Point> = {
  accessory: { x: 0.8, y: 0.15 },
  outerwear: { x: 0.42, y: 0.3 },
  top: { x: 0.42, y: 0.28 },
  dress: { x: 0.42, y: 0.42 },
  bottom: { x: 0.42, y: 0.64 },
  shoes: { x: 0.42, y: 0.88 },
  bag: { x: 0.8, y: 0.56 },
}

/**
 * A new piece goes on top, at its place on the body, so tapping a top, a
 * bottom and shoes already reads as an outfit. If that spot is taken (a
 * second top), it's set beside the first instead of hiding it.
 */
export function newLayer(layers: CanvasLayer[], itemId: string, scale = 1, category: Category = 'top'): CanvasLayer {
  const top = layers.reduce((m, l) => Math.max(m, l.z), -1)
  const spot = SPOT[category]
  let x = spot.x
  for (let i = 0; i < 6 && layers.some((l) => Math.abs(l.x - x) < 0.08 && Math.abs(l.y - spot.y) < 0.08); i++)
    x = spot.x + (i % 2 ? -1 : 1) * 0.16 * Math.ceil((i + 1) / 2)
  return clampLayer({ itemId, x, y: spot.y, scale, rotation: 0, z: top + 1 })
}

/**
 * Turns a Mix & Match flat-lay into free canvas layers, so a saved look can
 * be rearranged by hand. `aspect` is each image's height / width.
 */
export function layersFromFlatLay(slots: FlatLaySlot[], aspect: Record<string, number>): CanvasLayer[] {
  return normalizeZ(
    slots.map((s) => {
      const a = aspect[s.itemId] || 1
      // Fit the image inside its slot box (frame is 4:5, so slot height in width units is h / 0.8)
      const width = Math.min(s.w, s.h / CANVAS_ASPECT / a)
      return clampLayer({ itemId: s.itemId, x: s.x, y: s.y, scale: width / BASE_WIDTH, rotation: 0, z: s.z })
    }),
  )
}
