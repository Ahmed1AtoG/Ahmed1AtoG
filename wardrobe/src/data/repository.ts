import Dexie, { type EntityTable } from 'dexie'
import { activeProfileId, dbNameFor } from './profiles'
import type { Item, NewItem, NewOutfit, Outfit, SyncMeta, Wear } from './types'

/**
 * The repository is the ONLY place the UI talks to for data.
 * Today it is backed by IndexedDB (Dexie). Adding cloud sync later means
 * adding a sync engine that reads `syncedAt < updatedAt` records and pushes
 * them — screens don't change.
 */
export class WardrobeDB extends Dexie {
  items!: EntityTable<Item, 'id'>
  outfits!: EntityTable<Outfit, 'id'>
  wears!: EntityTable<Wear, 'id'>

  constructor(name = 'wardrobe') {
    super(name)
    this.version(1).stores({
      items: 'id, category, updatedAt, deletedAt, favorite, *tags, *seasons',
      outfits: 'id, mode, updatedAt, deletedAt, *itemIds',
    })
    this.version(2).stores({ wears: 'id, date, updatedAt, deletedAt, *itemIds' })
  }
}

const uuid = () => crypto.randomUUID()

function freshMeta(now = Date.now()): SyncMeta {
  return { id: uuid(), createdAt: now, updatedAt: now, deletedAt: null, syncedAt: null }
}

const isLive = <T extends SyncMeta>(r: T) => r.deletedAt === null

export interface MergeResult {
  /** Records that were new or newer than the local copy */
  items: number
  outfits: number
  wears: number
  /** Records the device already had in the same or a newer state */
  unchanged: number
}

export class Repository {
  readonly db: WardrobeDB

  constructor(db: WardrobeDB) {
    this.db = db
  }

  // ── Items ──
  async addItem(data: NewItem): Promise<Item> {
    const item: Item = { ...freshMeta(), ...data }
    await this.db.items.add(item)
    return item
  }

  async updateItem(id: string, patch: Partial<NewItem>): Promise<void> {
    await this.db.items.update(id, { ...patch, updatedAt: Date.now() })
  }

  /** Soft delete; also removes the item from any outfits that use it. */
  async deleteItem(id: string): Promise<void> {
    const now = Date.now()
    await this.db.transaction('rw', this.db.items, this.db.outfits, async () => {
      await this.db.items.update(id, { deletedAt: now, updatedAt: now })
      const affected = await this.db.outfits.where('itemIds').equals(id).toArray()
      for (const o of affected) {
        await this.db.outfits.update(o.id, {
          itemIds: o.itemIds.filter((x) => x !== id),
          layers: o.layers.filter((l) => l.itemId !== id),
          updatedAt: now,
        })
      }
    })
  }

  async listItems(): Promise<Item[]> {
    const all = await this.db.items.orderBy('updatedAt').reverse().toArray()
    return all.filter(isLive)
  }

  async getItem(id: string): Promise<Item | undefined> {
    const item = await this.db.items.get(id)
    return item && isLive(item) ? item : undefined
  }

  // ── Outfits ──
  async addOutfit(data: NewOutfit): Promise<Outfit> {
    const outfit: Outfit = { ...freshMeta(), ...data }
    await this.db.outfits.add(outfit)
    return outfit
  }

  async updateOutfit(id: string, patch: Partial<NewOutfit>): Promise<void> {
    await this.db.outfits.update(id, { ...patch, updatedAt: Date.now() })
  }

  async deleteOutfit(id: string): Promise<void> {
    const now = Date.now()
    await this.db.outfits.update(id, { deletedAt: now, updatedAt: now })
  }

  async listOutfits(): Promise<Outfit[]> {
    const all = await this.db.outfits.orderBy('updatedAt').reverse().toArray()
    return all.filter(isLive)
  }

  // ── Calendar ──
  /** Logs what was worn on a day, replacing anything logged for it before. */
  async logWear(date: string, itemIds: string[], outfitId: string | null = null): Promise<Wear> {
    const now = Date.now()
    return this.db.transaction('rw', this.db.wears, async () => {
      const existing = (await this.db.wears.where('date').equals(date).toArray()).find(isLive)
      if (existing) {
        const next = { ...existing, itemIds, outfitId, updatedAt: now }
        await this.db.wears.put(next)
        return next
      }
      const wear: Wear = { ...freshMeta(now), date, itemIds, outfitId }
      await this.db.wears.add(wear)
      return wear
    })
  }

  async deleteWear(id: string): Promise<void> {
    const now = Date.now()
    await this.db.wears.update(id, { deletedAt: now, updatedAt: now })
  }

  async listWears(): Promise<Wear[]> {
    return (await this.db.wears.orderBy('date').toArray()).filter(isLive)
  }

  // ── Backup ──
  /** Every record, tombstones included, so a restore also carries deletions. */
  async snapshot(): Promise<{ items: Item[]; outfits: Outfit[]; wears: Wear[] }> {
    const [items, outfits, wears] = await Promise.all([
      this.db.items.toArray(),
      this.db.outfits.toArray(),
      this.db.wears.toArray(),
    ])
    return { items, outfits, wears }
  }

  /**
   * Merges records into the database, last write wins: a record replaces the
   * local copy only if it is newer. Restoring an old backup never overwrites
   * newer edits, and restoring the same file twice changes nothing.
   */
  async merge(data: { items: Item[]; outfits: Outfit[]; wears?: Wear[] }): Promise<MergeResult> {
    const result: MergeResult = { items: 0, outfits: 0, wears: 0, unchanged: 0 }
    const incomingWears = data.wears ?? []
    const newer = <T extends SyncMeta>(records: T[], local: (T | undefined)[]) =>
      records.filter((r, i) => {
        const l = local[i]
        if (l && r.updatedAt <= l.updatedAt) return (result.unchanged++, false)
        return true
      })
    await this.db.transaction('rw', this.db.items, this.db.outfits, this.db.wears, async () => {
      const items = newer(data.items, await this.db.items.bulkGet(data.items.map((r) => r.id)))
      const outfits = newer(data.outfits, await this.db.outfits.bulkGet(data.outfits.map((r) => r.id)))
      const wears = newer(incomingWears, await this.db.wears.bulkGet(incomingWears.map((r) => r.id)))
      await this.db.items.bulkPut(items)
      await this.db.outfits.bulkPut(outfits)
      await this.db.wears.bulkPut(wears)
      result.items = items.length
      result.outfits = outfits.length
      result.wears = wears.length
    })
    return result
  }

  // ── Sync hooks (used by the future sync engine) ──
  async pendingChanges(): Promise<{ items: Item[]; outfits: Outfit[] }> {
    const dirty = <T extends SyncMeta>(r: T) => r.syncedAt === null || r.syncedAt < r.updatedAt
    const [items, outfits] = await Promise.all([this.db.items.toArray(), this.db.outfits.toArray()])
    return { items: items.filter(dirty), outfits: outfits.filter(dirty) }
  }
}

/** The open closet's database (see profiles.ts) */
export const db = new WardrobeDB(dbNameFor(activeProfileId()))
export const repo = new Repository(db)
