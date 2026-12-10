import type { Category, Item, Season } from '../data/types'
import { colorName } from './color'

export const CATEGORY_LABEL: Record<Category, { one: string; many: string }> = {
  top: { one: 'Top', many: 'Tops' },
  bottom: { one: 'Bottom', many: 'Bottoms' },
  dress: { one: 'Dress', many: 'Dresses' },
  outerwear: { one: 'Jacket', many: 'Outerwear' },
  shoes: { one: 'Shoes', many: 'Shoes' },
  accessory: { one: 'Accessory', many: 'Accessories' },
  bag: { one: 'Bag', many: 'Bags' },
}

/** Noun used in suggested names ("Denim Pants" reads better than "Denim Bottom") */
const NOUN: Record<Category, string> = {
  top: 'Top',
  bottom: 'Pants',
  dress: 'Dress',
  outerwear: 'Jacket',
  shoes: 'Shoes',
  accessory: 'Accessory',
  bag: 'Bag',
}

export type SortKey = 'recent' | 'name' | 'color'

export interface ItemFilter {
  query: string
  category: Category | 'all'
  colors: string[]
  seasons: Season[]
  favoritesOnly: boolean
  sort: SortKey
}

export const EMPTY_FILTER: ItemFilter = {
  query: '',
  category: 'all',
  colors: [],
  seasons: [],
  favoritesOnly: false,
  sort: 'recent',
}

/** Number of filters set in the filter sheet (for the badge). */
export const activeFilterCount = (f: ItemFilter) =>
  f.colors.length + f.seasons.length + (f.favoritesOnly ? 1 : 0)

function haystack(item: Item): string {
  const cat = CATEGORY_LABEL[item.category]
  return [item.name, item.brand, item.subcategory, cat.one, cat.many, ...item.tags, ...item.colors.map(colorName)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * Search matches every word of the query anywhere in the item's name, brand,
 * category, color names or tags ("navy nike" finds a navy Nike hoodie).
 */
export function applyFilter(items: Item[], f: ItemFilter): Item[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean)
  const out = items.filter((item) => {
    if (f.category !== 'all' && item.category !== f.category) return false
    if (f.favoritesOnly && !item.favorite) return false
    if (f.colors.length && !f.colors.some((c) => item.colors.includes(c))) return false
    if (f.seasons.length && !f.seasons.some((s) => item.seasons.includes(s))) return false
    if (words.length) {
      const h = haystack(item)
      if (!words.every((w) => h.includes(w))) return false
    }
    return true
  })

  if (f.sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name))
  else if (f.sort === 'color') out.sort((a, b) => (a.colors[0] ?? '').localeCompare(b.colors[0] ?? ''))
  else out.sort((a, b) => b.createdAt - a.createdAt)
  return out
}

export function suggestName(colors: string[], category: Category): string {
  const c = colors[0] ? colorName(colors[0]) + ' ' : ''
  return c + NOUN[category]
}
