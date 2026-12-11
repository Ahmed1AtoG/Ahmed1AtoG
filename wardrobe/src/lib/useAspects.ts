import { useEffect, useState } from 'react'
import type { Item } from '../data/types'
import { loadImage } from './collage'

/** Height / width per image blob, measured once and shared by every card. */
const cache = new WeakMap<Blob, number>()
const imageOf = (i: Item) => i.cutout ?? i.photo

const known = (items: Item[]) => {
  const out: Record<string, number> = {}
  for (const i of items) {
    const blob = imageOf(i)
    const a = blob && cache.get(blob)
    if (a) out[i.id] = a
  }
  return out
}

/** Each piece's photo shape; `ready` once every image has been measured. */
export function useAspects(items: Item[]) {
  const [, bump] = useState(0)
  const missing = items.filter((i) => {
    const blob = imageOf(i)
    return blob && !cache.has(blob)
  })
  const key = missing.map((i) => i.id).join()

  useEffect(() => {
    if (!key) return
    let live = true
    Promise.all(
      missing.map(async (i) => {
        const blob = imageOf(i)!
        try {
          const img = await loadImage(blob)
          cache.set(blob, img.height / img.width)
        } catch {
          cache.set(blob, 1)
        }
      }),
    ).then(() => live && bump((n) => n + 1))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return { aspects: known(items), ready: missing.length === 0 }
}
