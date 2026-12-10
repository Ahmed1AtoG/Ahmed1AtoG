import type { Item } from '../data/types'
import { flatLay } from './flatlay'

const loadImage = (blob: Blob) =>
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

/**
 * Renders an outfit's flat-lay to a transparent PNG (same layout as the
 * gallery cards), stored with the outfit for sharing and export.
 */
export async function renderOutfitPreview(items: Item[], width = 600): Promise<Blob | null> {
  const height = Math.round(width * 1.25)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingQuality = 'high'

  const slots = flatLay(items).sort((a, b) => a.z - b.z)
  for (const slot of slots) {
    const item = items.find((i) => i.id === slot.itemId)
    const blob = item?.cutout ?? item?.photo
    if (!blob) continue
    try {
      const img = await loadImage(blob)
      const bw = slot.w * width
      const bh = slot.h * height
      const s = Math.min(bw / img.width, bh / img.height)
      const w = img.width * s
      const h = img.height * s
      ctx.shadowColor = 'rgb(0 0 0 / 0.18)'
      ctx.shadowBlur = width * 0.02
      ctx.shadowOffsetY = width * 0.012
      ctx.drawImage(img, slot.x * width - w / 2, slot.y * height - h / 2, w, h)
    } catch {
      // A piece that can't be decoded is left out of the preview
    }
  }
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}
