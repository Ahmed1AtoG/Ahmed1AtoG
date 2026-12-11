import type { CanvasLayer, Category } from '../data/types'
import { BASE_WIDTH, clampLayer, normalizeZ } from './canvas'

/**
 * A plain mannequin to dress on the canvas, like a paper doll: each piece
 * snaps to where it's worn, at a size that fits the body. Drawn in a 400×500
 * box (the canvas's 4:5 frame), so canvas fractions are x / 400 and y / 500.
 */
export const FIGURE_BOX = { w: 400, h: 500 }

/** The right half of the outline, from the neck down the arm, torso and leg to the crotch. */
const RIGHT: [number, number][] = [
  [208, 70],
  [210, 86],
  [232, 92],
  [252, 97],
  [264, 108],
  [268, 128],
  [270, 160],
  [272, 192],
  [274, 222],
  [276, 248],
  [280, 262],
  [276, 276],
  [266, 272],
  [262, 250],
  [260, 222],
  [256, 192],
  [252, 160],
  [246, 136],
  [246, 160],
  [240, 186],
  [234, 206],
  [240, 226],
  [248, 248],
  [248, 272],
  [244, 300],
  [238, 330],
  [232, 360],
  [232, 390],
  [226, 420],
  [220, 438],
  [226, 450],
  [232, 460],
  [214, 462],
  [206, 452],
  [208, 436],
  [210, 410],
  [212, 380],
  [212, 356],
  [210, 320],
  [204, 290],
  [200, 282],
]

/** A smooth closed curve through the points (Catmull-Rom as cubic Béziers). */
function smooth(points: [number, number][]): string {
  const n = points.length
  const at = (i: number) => points[(i + n) % n]
  const r = (v: number) => Math.round(v * 10) / 10
  let d = `M${at(0)[0]} ${at(0)[1]}`
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${p2[0]} ${p2[1]}`
  }
  return d + 'Z'
}

const LEFT = RIGHT.slice(0, -1)
  .reverse()
  .map(([x, y]) => [FIGURE_BOX.w - x, y] as [number, number])

/** Body outline as an SVG path (also drawable with Path2D) */
export const FIGURE_BODY = smooth([...RIGHT, ...LEFT])
/** Head: an ellipse, as center and radii */
export const FIGURE_HEAD = { cx: 200, cy: 46, rx: 20, ry: 25 }

type Fit = { width: number; x: number } & ({ top: number } | { bottom: number } | { y: number })

/** Where each kind of piece sits on the figure: its width, and the line it hangs from (or rests on). */
const FIT: Record<Category, Fit> = {
  top: { width: 168, x: 200, top: 84 },
  outerwear: { width: 184, x: 200, top: 80 },
  dress: { width: 150, x: 200, top: 84 },
  bottom: { width: 128, x: 200, top: 196 },
  shoes: { width: 92, x: 200, bottom: 466 },
  bag: { width: 96, x: 304, y: 280 },
  accessory: { width: 64, x: 322, y: 118 },
}

/** Back to front: trousers under a shirt, a jacket over both, the bag on top */
const RANK: Record<Category, number> = {
  bottom: 0,
  shoes: 1,
  dress: 2,
  top: 3,
  outerwear: 4,
  bag: 5,
  accessory: 6,
}

/** A dress takes the place of a top and a bottom, and either of those the place of a dress. */
function replaces(next: Category, current: Category) {
  if (next === current) return true
  if (next === 'dress') return current === 'top' || current === 'bottom'
  if (current === 'dress') return next === 'top' || next === 'bottom'
  return false
}

/** The piece placed on the figure. `aspect` is its image's height / width. */
export function figureLayer(itemId: string, category: Category, aspect = 1.2): CanvasLayer {
  const fit = FIT[category]
  const height = fit.width * aspect
  const y = 'top' in fit ? fit.top + height / 2 : 'bottom' in fit ? fit.bottom - height / 2 : fit.y
  return clampLayer({
    itemId,
    x: fit.x / FIGURE_BOX.w,
    y: y / FIGURE_BOX.h,
    scale: fit.width / FIGURE_BOX.w / BASE_WIDTH,
    rotation: 0,
    z: 0,
  })
}

/**
 * Puts a piece on the figure, taking off whatever it replaces (another top,
 * or a top and bottom for a dress), and slots it into the stack by where it's
 * worn while keeping the order of the rest as arranged.
 */
export function dressFigure(
  layers: CanvasLayer[],
  categoryOf: (itemId: string) => Category | undefined,
  piece: { id: string; category: Category },
  aspect?: number,
): { layers: CanvasLayer[]; removed: string[] } {
  const removed = layers
    .filter((l) => l.itemId !== piece.id)
    .filter((l) => {
      const c = categoryOf(l.itemId)
      return !!c && replaces(piece.category, c)
    })
    .map((l) => l.itemId)
  const kept = layers.filter((l) => l.itemId !== piece.id && !removed.includes(l.itemId))
  const below = kept.filter((l) => {
    const c = categoryOf(l.itemId)
    return c !== undefined && RANK[c] <= RANK[piece.category]
  })
  const z = below.length ? Math.max(...below.map((l) => l.z)) + 0.5 : -0.5
  return { layers: normalizeZ([...kept, { ...figureLayer(piece.id, piece.category, aspect), z }]), removed }
}
