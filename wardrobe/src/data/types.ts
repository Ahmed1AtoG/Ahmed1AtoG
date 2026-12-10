/**
 * Domain model. Every record is sync-ready:
 *  - `id` is a client-generated UUID, so records can be created offline
 *  - `updatedAt` drives last-write-wins conflict resolution
 *  - `deletedAt` is a tombstone (soft delete) so deletions can propagate
 *  - `syncedAt` marks the last time the record was pushed to a server
 */
export interface SyncMeta {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
  syncedAt: number | null
}

export const CATEGORIES = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory', 'bag'] as const
export type Category = (typeof CATEGORIES)[number]

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]

export interface Item extends SyncMeta {
  /** Original photo (Blob kept locally; becomes a storage URL once synced) */
  photo: Blob | null
  /** Background-removed PNG cutout */
  cutout: Blob | null
  name: string
  category: Category
  subcategory: string | null
  /** Dominant colors as hex strings, most dominant first */
  colors: string[]
  seasons: Season[]
  brand: string | null
  tags: string[]
  favorite: boolean
}

export type OutfitMode = 'rows' | 'canvas'

export interface CanvasLayer {
  itemId: string
  /** Position as a fraction of canvas size (0–1), so layouts scale across screens */
  x: number
  y: number
  scale: number
  rotation: number
  z: number
}

export interface Outfit extends SyncMeta {
  name: string
  itemIds: string[]
  mode: OutfitMode
  layers: CanvasLayer[]
  /** Rendered preview image */
  preview: Blob | null
  tags: string[]
}

export type NewItem = Omit<Item, keyof SyncMeta>
export type NewOutfit = Omit<Outfit, keyof SyncMeta>
