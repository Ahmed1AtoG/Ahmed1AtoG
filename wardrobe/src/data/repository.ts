import Dexie, { type EntityTable } from 'dexie'
import type { Item, NewItem, NewOutfit, Outfit, SyncMeta } from './types'

/**
 * The repository is the ONLY place the UI talks to for data.
 * Today it is backed by IndexedDB (Dexie). Adding cloud sync later means
 * adding a sync engine that reads `syncedAt < updatedAt` records and pushes
 * them — screens don't change.
 */
export class WardrobeDB extends Dexie {
  items!: EntityTable<Item, 'id'>
  outfits!: EntityTable<Outfit, 'id'>

  constructor(name = 'wardrobe') {
    super(name)
    this.version(1).stores({
      items: 'id, category, updatedAt, deletedAt, favorite, *tags, *seasons',
      outfits: 'id, mode, updatedAt, deletedAt, *itemIds',
    })
  }
}

const uuid = () => crypto.randomUUID()

function freshMeta(now = Date.now()): SyncMeta {
  return { id: uuid(), createdAt: now, updatedAt: now, deletedAt: null, syncedAt: null }
}

const isLive = <T extends SyncMeta>(r: T) => r.deletedAt === null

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

  // ── Sync hooks (used by the future sync engine) ──
  async pendingChanges(): Promise<{ items: Item[]; outfits: Outfit[] }> {
    const dirty = <T extends SyncMeta>(r: T) => r.syncedAt === null || r.syncedAt < r.updatedAt
    const [items, outfits] = await Promise.all([this.db.items.toArray(), this.db.outfits.toArray()])
    return { items: items.filter(dirty), outfits: outfits.filter(dirty) }
  }
}

export const db = new WardrobeDB()
export const repo = new Repository(db)
