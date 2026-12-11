import { describe, expect, it } from 'vitest'
import type { Item, Wear } from '../data/types'
import { dayKey, lastWornLabel, monthGrid, wearStats } from './stats'

const old = new Date(2026, 0, 1).getTime()
const item = (id: string, extra: Partial<Item> = {}): Item => ({
  id,
  createdAt: old,
  updatedAt: old,
  deletedAt: null,
  syncedAt: null,
  photo: null,
  cutout: null,
  name: id,
  category: 'top',
  subcategory: null,
  colors: [],
  seasons: [],
  brand: null,
  tags: [],
  favorite: false,
  ...extra,
})
const wear = (date: string, itemIds: string[]): Wear => ({
  id: date,
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
  syncedAt: null,
  date,
  itemIds,
  outfitId: null,
})

describe('wearStats', () => {
  const today = '2026-12-11'
  const items = [
    item('tee', { price: 20 }),
    item('jeans', { price: 90 }),
    item('coat', { price: 300 }),
    item('scarf'),
    item('new', { createdAt: new Date(2026, 11, 9).getTime() }),
  ]
  const wears = [
    wear('2026-12-01', ['tee', 'jeans']),
    wear('2026-12-05', ['tee', 'jeans', 'tee']), // a duplicate id counts once
    wear('2026-12-10', ['tee']),
    wear('2026-10-02', ['scarf']),
    wear('2026-12-20', ['coat']), // in the future: ignored
  ]
  const s = wearStats(items, wears, today)

  it('counts wears and the last day worn', () => {
    expect(s.byItem.get('tee')).toMatchObject({
      wears: 3,
      lastWorn: '2026-12-10',
    })
    expect(s.byItem.get('coat')).toMatchObject({ wears: 0, lastWorn: null })
    expect(s.mostWorn.map((x) => x.item.id)).toEqual(['tee', 'jeans', 'scarf'])
  })

  it('lists pieces not worn lately, never-worn first, sparing new ones', () => {
    expect(s.notLately.map((x) => x.item.id)).toEqual(['coat', 'scarf'])
  })

  it('works out cost per wear, best value first', () => {
    expect(s.costPerWear.map((x) => [x.item.id, x.costPerWear])).toEqual([
      ['tee', 20 / 3],
      ['jeans', 45],
      ['coat', 300],
    ])
  })

  it('counts days logged this month', () => {
    expect(s.daysThisMonth).toBe(3)
  })
})

describe('calendar helpers', () => {
  it('builds a month grid starting on the given weekday', () => {
    const g = monthGrid(2026, 11, 0) // December 2026 starts on a Tuesday
    expect(g[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(g.flat().filter(Boolean)).toHaveLength(31)
    expect(g.every((w) => w.length === 7)).toBe(true)
    expect(monthGrid(2026, 11, 1)[0][0]).toBe(null) // Monday start: Tue is 2nd
    expect(monthGrid(2026, 11, 1)[0][1]).toBe('2026-12-01')
  })

  it('labels how long ago', () => {
    expect(lastWornLabel(null, '2026-12-11')).toBe('Never')
    expect(lastWornLabel('2026-12-11', '2026-12-11')).toBe('Today')
    expect(lastWornLabel('2026-12-10', '2026-12-11')).toBe('Yesterday')
    expect(lastWornLabel('2026-12-04', '2026-12-11')).toBe('7 days ago')
    expect(lastWornLabel('2026-11-13', '2026-12-11')).toBe('4 weeks ago')
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('parsePrice', () => {
  it('reads prices as people type them', async () => {
    const { parsePrice } = await import('./price')
    expect(parsePrice('')).toBeNull()
    expect(parsePrice('1,250')).toBe(1250)
    expect(parsePrice('EGP 300')).toBe(300)
    expect(parsePrice('19.99')).toBe(19.99)
    expect(parsePrice('19,99')).toBe(19.99)
    expect(parsePrice('abc')).toBeNull()
  })
})
