import { describe, expect, it } from 'vitest'
import type { Item } from '../data/types'
import { applyFilter, EMPTY_FILTER, suggestName } from './filter'

let t = 0
const item = (p: Partial<Item>): Item => ({
  id: String(++t),
  createdAt: t,
  updatedAt: t,
  deletedAt: null,
  syncedAt: null,
  photo: null,
  cutout: null,
  name: 'Item',
  category: 'top',
  subcategory: null,
  colors: [],
  seasons: [],
  brand: null,
  tags: [],
  favorite: false,
  ...p,
})

const NAVY = '#1f2a4a'
const RED = '#d0312d'

const items = [
  item({ name: 'Hoodie', brand: 'Nike', colors: [NAVY], seasons: ['winter'] }),
  item({ name: 'Jeans', category: 'bottom', colors: ['#4b6a8e'], favorite: true }),
  item({ name: 'Summer Dress', category: 'dress', colors: [RED], seasons: ['summer'] }),
]

const names = (r: Item[]) => r.map((i) => i.name)

describe('applyFilter', () => {
  it('sorts newest first by default', () => {
    expect(names(applyFilter(items, EMPTY_FILTER))).toEqual(['Summer Dress', 'Jeans', 'Hoodie'])
  })

  it('searches across brand and color names, all words required', () => {
    expect(names(applyFilter(items, { ...EMPTY_FILTER, query: 'navy nike' }))).toEqual(['Hoodie'])
    expect(names(applyFilter(items, { ...EMPTY_FILTER, query: 'denim' }))).toEqual(['Jeans'])
    expect(names(applyFilter(items, { ...EMPTY_FILTER, query: 'dresses' }))).toEqual(['Summer Dress'])
    expect(applyFilter(items, { ...EMPTY_FILTER, query: 'navy red' })).toHaveLength(0)
  })

  it('combines category, color, season and favorite filters', () => {
    expect(names(applyFilter(items, { ...EMPTY_FILTER, category: 'bottom' }))).toEqual(['Jeans'])
    expect(names(applyFilter(items, { ...EMPTY_FILTER, colors: [RED, NAVY] }))).toEqual(['Summer Dress', 'Hoodie'])
    expect(names(applyFilter(items, { ...EMPTY_FILTER, seasons: ['winter'] }))).toEqual(['Hoodie'])
    expect(names(applyFilter(items, { ...EMPTY_FILTER, favoritesOnly: true }))).toEqual(['Jeans'])
  })

  it('sorts by name', () => {
    expect(names(applyFilter(items, { ...EMPTY_FILTER, sort: 'name' }))).toEqual(['Hoodie', 'Jeans', 'Summer Dress'])
  })
})

describe('suggestName', () => {
  it('uses the dominant color and category', () => {
    expect(suggestName([NAVY], 'outerwear')).toBe('Navy Jacket')
    expect(suggestName([], 'shoes')).toBe('Shoes')
  })
})
