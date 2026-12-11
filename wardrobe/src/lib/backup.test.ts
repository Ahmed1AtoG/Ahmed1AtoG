import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { Repository, WardrobeDB } from '../data/repository'
import type { NewItem } from '../data/types'
import { backupFileName, decodeBackup, encodeBackup } from './backup'

const png = new Blob([new Uint8Array([137, 80, 78, 71, 0, 255, 1, 2])], { type: 'image/png' })
const shirt: NewItem = {
  photo: null,
  cutout: png,
  name: 'White Oxford',
  category: 'top',
  subcategory: null,
  colors: ['#f5f5f2'],
  seasons: [],
  brand: null,
  tags: [],
  favorite: true,
}
const fresh = () => new Repository(new WardrobeDB(`test-${crypto.randomUUID()}`))

describe('backup', () => {
  it('round-trips items, outfits and images to another device', async () => {
    const a = fresh()
    const item = await a.addItem(shirt)
    await a.addOutfit({ name: 'Look', itemIds: [item.id], mode: 'rows', layers: [], preview: png, tags: [] })
    await a.logWear('2026-12-01', [item.id])

    const text = await encodeBackup(await a.snapshot())
    const b = fresh()
    const result = await b.merge(decodeBackup(text))

    expect(result).toEqual({ items: 1, outfits: 1, wears: 1, unchanged: 0 })
    expect((await b.listWears())[0]).toMatchObject({ date: '2026-12-01', itemIds: [item.id] })
    const [restored] = await b.listItems()
    expect(restored.name).toBe('White Oxford')
    expect(new Uint8Array(await restored.cutout!.arrayBuffer())).toEqual(new Uint8Array(await png.arrayBuffer()))
    expect(restored.cutout!.type).toBe('image/png')
    expect((await b.listOutfits())[0].itemIds).toEqual([item.id])
  })

  it('keeps newer local edits and is safe to import twice', async () => {
    const repo = fresh()
    const item = await repo.addItem(shirt)
    const text = await encodeBackup(await repo.snapshot())
    await new Promise((r) => setTimeout(r, 5))
    await repo.updateItem(item.id, { name: 'Renamed later' })

    expect(await repo.merge(decodeBackup(text))).toEqual({ items: 0, outfits: 0, wears: 0, unchanged: 1 })
    expect((await repo.getItem(item.id))!.name).toBe('Renamed later')
  })

  it('carries deletions', async () => {
    const repo = fresh()
    const item = await repo.addItem(shirt)
    const other = fresh()
    await other.merge(decodeBackup(await encodeBackup(await repo.snapshot())))
    await new Promise((r) => setTimeout(r, 5))
    await repo.deleteItem(item.id)
    await other.merge(decodeBackup(await encodeBackup(await repo.snapshot())))
    expect(await other.listItems()).toHaveLength(0)
  })

  it('rejects files that are not backups', () => {
    expect(() => decodeBackup('not json')).toThrow("isn't a Wardrobe backup")
    expect(() => decodeBackup('{"app":"other","items":[],"outfits":[]}')).toThrow("isn't a Wardrobe backup")
    expect(() => decodeBackup('{"app":"wardrobe","version":99,"items":[],"outfits":[]}')).toThrow('newer version')
    expect(() => decodeBackup('{"app":"wardrobe","version":1,"items":[{"name":"x"}],"outfits":[]}')).toThrow('damaged')
    // Version 1 files (before the calendar) still restore
    expect(decodeBackup('{"app":"wardrobe","version":1,"exportedAt":1,"items":[],"outfits":[]}').wears).toEqual([])
  })

  it('names files by date', () => {
    expect(backupFileName(new Date('2026-12-10T12:00:00Z'))).toBe('wardrobe-backup-2026-12-10.json')
  })
})

describe('closets', () => {
  it('names the file after the closet and carries its name', async () => {
    const d = new Date('2026-12-11T10:00:00Z')
    expect(backupFileName(d)).toBe('wardrobe-backup-2026-12-11.json')
    expect(backupFileName(d, 'My Closet')).toBe('wardrobe-backup-2026-12-11.json')
    expect(backupFileName(d, 'Sara’s Closet')).toBe('wardrobe-sara-s-closet-2026-12-11.json')
    expect(backupFileName(d, 'أحمد')).toBe('wardrobe-أحمد-2026-12-11.json')
    const text = await encodeBackup({ items: [], outfits: [] }, 1, 'Sara')
    expect(decodeBackup(text).profile).toBe('Sara')
    expect(decodeBackup('{"app":"wardrobe","version":1,"exportedAt":1,"items":[],"outfits":[]}').profile).toBeNull()
  })
})
