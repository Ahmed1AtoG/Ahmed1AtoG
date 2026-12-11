import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { Repository, WardrobeDB } from './repository'
import type { NewItem } from './types'

const shirt: NewItem = {
  photo: null,
  cutout: null,
  name: 'White Oxford',
  category: 'top',
  subcategory: 'shirt',
  colors: ['#ffffff'],
  seasons: ['spring', 'summer'],
  brand: null,
  tags: [],
  favorite: false,
}

let repo: Repository

beforeEach(async () => {
  repo = new Repository(new WardrobeDB(`test-${crypto.randomUUID()}`))
})

describe('Repository', () => {
  it('creates items with sync metadata', async () => {
    const item = await repo.addItem(shirt)
    expect(item.id).toMatch(/[0-9a-f-]{36}/)
    expect(item.deletedAt).toBeNull()
    expect(item.syncedAt).toBeNull()
    expect(await repo.listItems()).toHaveLength(1)
  })

  it('bumps updatedAt on update', async () => {
    const item = await repo.addItem(shirt)
    await new Promise((r) => setTimeout(r, 5))
    await repo.updateItem(item.id, { favorite: true })
    const updated = await repo.getItem(item.id)
    expect(updated?.favorite).toBe(true)
    expect(updated!.updatedAt).toBeGreaterThan(item.updatedAt)
  })

  it('soft-deletes items and strips them from outfits', async () => {
    const a = await repo.addItem(shirt)
    const b = await repo.addItem({ ...shirt, name: 'Chinos', category: 'bottom' })
    const outfit = await repo.addOutfit({
      name: 'Casual',
      itemIds: [a.id, b.id],
      mode: 'canvas',
      layers: [
        { itemId: a.id, x: 0.5, y: 0.3, scale: 1, rotation: 0, z: 1 },
        { itemId: b.id, x: 0.5, y: 0.7, scale: 1, rotation: 0, z: 0 },
      ],
      preview: null,
      tags: [],
    })

    await repo.deleteItem(a.id)

    expect(await repo.listItems()).toHaveLength(1)
    expect(await repo.getItem(a.id)).toBeUndefined()
    // Tombstone is kept so the deletion can sync
    expect((await repo.db.items.get(a.id))?.deletedAt).not.toBeNull()

    const [o] = await repo.listOutfits()
    expect(o.id).toBe(outfit.id)
    expect(o.itemIds).toEqual([b.id])
    expect(o.layers.map((l) => l.itemId)).toEqual([b.id])
  })

  it('reports unsynced changes, including tombstones', async () => {
    const a = await repo.addItem(shirt)
    await repo.db.items.update(a.id, { syncedAt: Date.now() + 1000 })
    expect((await repo.pendingChanges()).items).toHaveLength(0)

    await repo.db.items.update(a.id, { syncedAt: 0 })
    await repo.deleteItem(a.id)
    expect((await repo.pendingChanges()).items).toHaveLength(1)
  })
})

describe('calendar', () => {
  it('keeps one record per day: logging again replaces it', async () => {
    const repo = new Repository(new WardrobeDB(`test-${crypto.randomUUID()}`))
    await repo.logWear('2026-12-01', ['a'])
    await repo.logWear('2026-12-01', ['b', 'c'], 'o1')
    await repo.logWear('2026-12-02', ['a'])
    const wears = await repo.listWears()
    expect(wears.map((w) => [w.date, w.itemIds, w.outfitId])).toEqual([
      ['2026-12-01', ['b', 'c'], 'o1'],
      ['2026-12-02', ['a'], null],
    ])
    await repo.deleteWear(wears[0].id)
    expect((await repo.listWears()).map((w) => w.date)).toEqual(['2026-12-02'])
  })
})
