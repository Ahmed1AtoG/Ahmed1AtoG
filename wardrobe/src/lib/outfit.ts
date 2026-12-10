import type { Category, Item } from '../data/types'
import { colorName } from './color'

/** Colors that go with anything; everything else counts as a statement color. */
const NEUTRALS = new Set(['Black', 'Gray', 'White', 'Beige', 'Brown', 'Navy', 'Denim'])

export const isStatement = (item: Pick<Item, 'colors'>) => !!item.colors[0] && !NEUTRALS.has(colorName(item.colors[0]))

export const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id))

/** "Navy Tee & Straight Jeans": the first two clothing pieces, in body order. */
export function suggestOutfitName(pieces: Pick<Item, 'name' | 'category'>[]): string {
  const clothes = pieces.filter((p) => !['shoes', 'bag', 'accessory'].includes(p.category))
  const named = (clothes.length ? clothes : pieces).slice(0, 2).map((p) => p.name)
  return named.join(' & ') || 'New Outfit'
}

/**
 * New picks for every unlocked row. Each row's other pieces are tried in a
 * random order, taking the first that keeps the look to one statement color,
 * so a shuffle doesn't put a red top on green trousers. When no piece can
 * (every choice is loud), the row still changes. Locked and single-item rows stay put.
 */
export function shufflePicks(
  rows: Category[],
  options: Partial<Record<Category, Item[]>>,
  current: Partial<Record<Category, string>>,
  locked: Category[],
  rand: () => number = Math.random,
): Partial<Record<Category, string>> {
  const pickOf = (c: Category, id = current[c]) => options[c]?.find((i) => i.id === id)
  const free = rows.filter((c) => !locked.includes(c) && (options[c]?.length ?? 0) > 1)
  // Statement colors already fixed by locked or unchangeable rows
  let loud = rows.filter((c) => !free.includes(c)).map((c) => pickOf(c)).filter((i) => i && isStatement(i)).length

  // Rows with the fewest neutral pieces choose first, while there's still room for their color
  const neutralCount = (c: Category) => options[c]!.filter((i) => i.id !== current[c] && !isStatement(i)).length
  const next: Partial<Record<Category, string>> = {}
  for (const c of [...free].sort((x, y) => neutralCount(x) - neutralCount(y))) {
    const order = options[c]!.filter((i) => i.id !== current[c])
      .map((i) => ({ i, k: rand() }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.i)
    const chosen = order.find((i) => loud + (isStatement(i) ? 1 : 0) <= 1) ?? order[0]
    next[c] = chosen.id
    if (isStatement(chosen)) loud++
  }
  return next
}
