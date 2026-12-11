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

/** A rectangle as fractions (0–1) of the photo's width and height */
export interface CutoutBox {
  x: number
  y: number
  w: number
  h: number
}

export interface Item extends SyncMeta {
  /** Original photo (Blob kept locally; becomes a storage URL once synced) */
  photo: Blob | null
  /** Background-removed PNG cutout */
  cutout: Blob | null
  /** Where the cutout sits in the photo (fractions), for touching it up. Missing on older items. */
  cutoutBox?: CutoutBox | null
  name: string
  category: Category
  subcategory: string | null
  /** Dominant colors as hex strings, most dominant first */
  colors: string[]
  seasons: Season[]
  brand: string | null
  tags: string[]
  favorite: boolean
  /** What it cost, for cost per wear. Missing on older items. */
  price?: number | null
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
  /** Canvas outfits dressed on the mannequin */
  figure?: boolean
  /** Rendered preview image */
  preview: Blob | null
  tags: string[]
}

/** What was worn on a day: one record per calendar day */
export interface Wear extends SyncMeta {
  /** Local calendar date, YYYY-MM-DD */
  date: string
  itemIds: string[]
  /** The saved outfit it came from, if any */
  outfitId: string | null
}

export type NewItem = Omit<Item, keyof SyncMeta>
export type NewOutfit = Omit<Outfit, keyof SyncMeta>
