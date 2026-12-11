import { FIGURE_BODY, FIGURE_BOX, FIGURE_HEAD } from './figure'
import type { CanvasLayer, Item } from '../data/types'
import { BASE_WIDTH, CANVAS_ASPECT, layersFromFlatLay } from './canvas'
import { flatLay } from './flatlay'

export const loadImage = (blob: Blob) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = (e) => {
      URL.revokeObjectURL(url)
      reject(e)
    }
    img.src = url
  })

const imageOf = (item: Item | undefined) => item?.cutout ?? item?.photo ?? null

/** Height / width of each piece's image, used to fit pieces into boxes. */
export async function imageAspects(items: Item[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  await Promise.all(
    items.map(async (i) => {
      const blob = imageOf(i)
      if (!blob) return
      try {
        const img = await loadImage(blob)
        out[i.id] = img.height / img.width
      } catch {
        // Unreadable image: the caller falls back to a square
      }
    }),
  )
  return out
}

/** Mix & Match outfits keep no layers; derive them from the flat-lay. */
export async function layersForOutfit(items: Item[], layers: CanvasLayer[]): Promise<CanvasLayer[]> {
  if (layers.length) return layers
  const aspects = await imageAspects(items)
  return layersFromFlatLay(flatLay(items, aspects), aspects)
}

/**
 * Draws layers to a PNG: transparent for stored previews, or on a soft
 * background for images people share.
 */
export async function renderLayers(
  items: Item[],
  layers: CanvasLayer[],
  { width = 600, background, figure }: { width?: number; background?: string; figure?: boolean } = {},
): Promise<Blob | null> {
  const height = Math.round(width / CANVAS_ASPECT)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingQuality = 'high'
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, height)
  }
  if (figure) drawFigure(ctx, width, height)

  for (const layer of [...layers].sort((a, b) => a.z - b.z)) {
    const item = items.find((i) => i.id === layer.itemId)
    const blob = imageOf(item)
    if (!item || !blob) continue
    try {
      const img = await loadImage(blob)
      const w = BASE_WIDTH * layer.scale * width
      const h = (w * img.height) / img.width
      ctx.save()
      ctx.translate(layer.x * width, layer.y * height)
      ctx.rotate((layer.rotation * Math.PI) / 180)
      if (item.cutout) {
        ctx.shadowColor = 'rgb(0 0 0 / 0.18)'
        ctx.shadowBlur = width * 0.02
        ctx.shadowOffsetY = width * 0.012
      }
      ctx.drawImage(img, -w / 2, -h / 2, w, h)
      ctx.restore()
    } catch {
      // A piece that can't be decoded is left out
    }
  }
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

/** The mannequin, in the same soft grey as on screen (light appearance). */
function drawFigure(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.save()
  ctx.scale(width / FIGURE_BOX.w, height / FIGURE_BOX.h)
  const shape = new Path2D(FIGURE_BODY)
  shape.ellipse(FIGURE_HEAD.cx, FIGURE_HEAD.cy, FIGURE_HEAD.rx, FIGURE_HEAD.ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgb(0 0 0 / 0.09)'
  ctx.strokeStyle = 'rgb(0 0 0 / 0.16)'
  ctx.lineWidth = 1.5
  ctx.lineJoin = 'round'
  ctx.fill(shape)
  ctx.stroke(shape)
  ctx.restore()
}

/** Stored preview for an outfit made in Mix & Match. */
export async function renderOutfitPreview(items: Item[], width = 600): Promise<Blob | null> {
  return renderLayers(items, await layersForOutfit(items, []), { width })
}

/** Background for shared images: the light porcelain of the app */
export const SHARE_BACKGROUND = '#eeeef2'
