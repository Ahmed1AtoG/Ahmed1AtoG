/** Pure helpers for the cutout touch-up brush. Masks are 0–255 alpha, one byte per pixel. */

export type BrushMode = 'erase' | 'restore'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Paints a soft round brush along a straight segment. Erase lowers the mask
 * toward 0, restore raises it toward 255; the soft rim blends so edges stay
 * smooth. Returns the rectangle that changed (for a partial redraw).
 */
export function paintStroke(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
  radius: number,
  mode: BrushMode,
): Rect | null {
  const feather = Math.max(1, radius * 0.3)
  const x0 = Math.max(0, Math.floor(Math.min(from.x, to.x) - radius - 1))
  const y0 = Math.max(0, Math.floor(Math.min(from.y, to.y) - radius - 1))
  const x1 = Math.min(width - 1, Math.ceil(Math.max(from.x, to.x) + radius + 1))
  const y1 = Math.min(height - 1, Math.ceil(Math.max(from.y, to.y) + radius + 1))
  if (x0 > x1 || y0 > y1) return null
  const dx = to.x - from.x
  const dy = to.y - from.y
  const len2 = dx * dx + dy * dy
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      // Distance from the pixel centre to the segment
      const px = x + 0.5
      const py = y + 0.5
      const t = len2 ? Math.max(0, Math.min(1, ((px - from.x) * dx + (py - from.y) * dy) / len2)) : 0
      const d = Math.hypot(px - (from.x + t * dx), py - (from.y + t * dy))
      if (d >= radius) continue
      const strength = Math.min(1, (radius - d) / feather)
      const i = y * width + x
      if (mode === 'erase') mask[i] = Math.min(mask[i], Math.round(255 * (1 - strength)))
      else mask[i] = Math.max(mask[i], Math.round(255 * strength))
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

/**
 * What the editor shows: kept pixels as they are, removed ones as a faint
 * ghost over a checkerboard, so it's clear what Restore would bring back.
 */
export function composite(
  out: Uint8ClampedArray,
  photo: Uint8ClampedArray,
  mask: Uint8ClampedArray,
  width: number,
  rect: Rect,
  ghost = 0.22,
) {
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    for (let x = rect.x; x < rect.x + rect.w; x++) {
      const i = y * width + x
      const a = mask[i] / 255
      const checker = ((x >> 4) + (y >> 4)) & 1 ? 236 : 206
      const keep = a + (1 - a) * ghost
      const p = i * 4
      for (let c = 0; c < 3; c++) out[p + c] = photo[p + c] * keep + checker * (1 - keep)
      out[p + 3] = 255
    }
  }
}

/** Places a cutout's alpha back into a full-size mask at its box (fractions of the photo). */
export function maskFromCutout(
  cutoutAlpha: Uint8ClampedArray,
  cw: number,
  ch: number,
  box: { x: number; y: number; w: number; h: number },
  width: number,
  height: number,
): Uint8ClampedArray {
  const mask = new Uint8ClampedArray(width * height)
  const bx = box.x * width
  const by = box.y * height
  const bw = box.w * width
  const bh = box.h * height
  const x0 = Math.max(0, Math.floor(bx))
  const y0 = Math.max(0, Math.floor(by))
  const x1 = Math.min(width, Math.ceil(bx + bw))
  const y1 = Math.min(height, Math.ceil(by + bh))
  for (let y = y0; y < y1; y++) {
    const sy = Math.min(ch - 1, Math.max(0, Math.floor(((y + 0.5 - by) / bh) * ch)))
    for (let x = x0; x < x1; x++) {
      const sx = Math.min(cw - 1, Math.max(0, Math.floor(((x + 0.5 - bx) / bw) * cw)))
      mask[y * width + x] = cutoutAlpha[(sy * cw + sx) * 4 + 3]
    }
  }
  return mask
}
