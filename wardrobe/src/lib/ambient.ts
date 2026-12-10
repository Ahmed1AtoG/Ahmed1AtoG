import { useEffect } from 'react'
import type { Item } from '../data/types'
import { hexToRgb, rgbToLab } from './color'

/**
 * The ambient light behind the glass takes its color from the closet itself:
 * the three most present chromatic colors (neutrals don't tint light well).
 * Each item's main color counts fully, its secondary colors count half.
 */
export function closetAmbient(items: Pick<Item, 'colors'>[], max = 3): string[] {
  const weight = new Map<string, number>()
  for (const item of items) {
    item.colors.forEach((hex, i) => {
      const [, a, b] = rgbToLab(hexToRgb(hex))
      const chroma = Math.hypot(a, b)
      if (chroma < 12) return
      weight.set(hex, (weight.get(hex) ?? 0) + (i === 0 ? 1 : 0.5) * (0.4 + chroma / 80))
    })
  }
  return [...weight.entries()]
    .sort((x, y) => y[1] - x[1])
    .slice(0, max)
    .map(([hex]) => hex)
}

/** Writes the closet colors into --closet-1..3; falls back to the stylesheet defaults. */
export function useClosetAmbient(items: Item[] | undefined) {
  const key = items ? closetAmbient(items).join() : ''
  useEffect(() => {
    const style = document.documentElement.style
    const colors = key ? key.split(',') : []
    for (let i = 0; i < 3; i++) {
      // Fewer than three colors: reuse them rather than mixing in the defaults
      const hex = colors.length ? colors[i % colors.length] : null
      if (hex) style.setProperty(`--closet-${i + 1}`, hex)
      else style.removeProperty(`--closet-${i + 1}`)
    }
  }, [key])
}
