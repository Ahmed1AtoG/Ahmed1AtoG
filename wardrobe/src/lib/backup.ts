import type { Item, Outfit, Wear } from '../data/types'

/**
 * Backup file: one JSON document with images inlined as base64 data URLs,
 * so it survives being emailed, saved to Files or iCloud Drive, and opened
 * on another device.
 */
export const BACKUP_APP = 'wardrobe'
/** 2 added the calendar (wears); version 1 files still restore */
export const BACKUP_VERSION = 2

type Encoded<T, K extends keyof T> = Omit<T, K> & { [P in K]: string | null }
type ItemJSON = Encoded<Item, 'photo' | 'cutout'>
type OutfitJSON = Encoded<Outfit, 'preview'>

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: number
  /** Name of the closet it came from (backups before profiles have none) */
  profile?: string
  items: ItemJSON[]
  outfits: OutfitJSON[]
  wears?: Wear[]
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  // Chunked so large images don't overflow the argument limit
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

async function blobToDataUrl(blob: Blob | null): Promise<string | null> {
  if (!blob) return null
  return `data:${blob.type || 'application/octet-stream'};base64,${bytesToBase64(new Uint8Array(await blob.arrayBuffer()))}`
}

function dataUrlToBlob(url: string | null): Blob | null {
  if (!url) return null
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url)
  if (!m || !m[2]) throw new BackupError('An image in the backup is damaged.')
  const bin = atob(m[3])
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: m[1] })
}

export class BackupError extends Error {}

export async function encodeBackup(
  data: { items: Item[]; outfits: Outfit[]; wears?: Wear[] },
  now = Date.now(),
  profile?: string,
): Promise<string> {
  const file: BackupFile = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now,
    profile,
    items: await Promise.all(
      data.items.map(async (i) => ({
        ...i,
        photo: await blobToDataUrl(i.photo),
        cutout: await blobToDataUrl(i.cutout),
      })),
    ),
    outfits: await Promise.all(data.outfits.map(async (o) => ({ ...o, preview: await blobToDataUrl(o.preview) }))),
    wears: data.wears ?? [],
  }
  return JSON.stringify(file)
}

const isRecord = (r: unknown): r is { id: string; updatedAt: number } =>
  !!r &&
  typeof r === 'object' &&
  typeof (r as { id: unknown }).id === 'string' &&
  typeof (r as { updatedAt: unknown }).updatedAt === 'number'

export function decodeBackup(text: string): {
  items: Item[]
  outfits: Outfit[]
  wears: Wear[]
  exportedAt: number
  profile: string | null
} {
  let file: BackupFile
  try {
    file = JSON.parse(text)
  } catch {
    throw new BackupError("This file isn't a Wardrobe backup.")
  }
  if (!file || file.app !== BACKUP_APP || !Array.isArray(file.items) || !Array.isArray(file.outfits))
    throw new BackupError("This file isn't a Wardrobe backup.")
  if (file.version > BACKUP_VERSION)
    throw new BackupError('This backup was made by a newer version. Update the app first.')
  const wears = file.wears ?? []
  if (!Array.isArray(wears) || ![...file.items, ...file.outfits, ...wears].every(isRecord))
    throw new BackupError('This backup is damaged.')
  return {
    exportedAt: file.exportedAt,
    profile: typeof file.profile === 'string' ? file.profile : null,
    items: file.items.map((i) => ({ ...i, photo: dataUrlToBlob(i.photo), cutout: dataUrlToBlob(i.cutout) })),
    outfits: file.outfits.map((o) => ({ ...o, layers: o.layers ?? [], preview: dataUrlToBlob(o.preview) })),
    wears,
  }
}

/** wardrobe-backup-2026-12-11.json, or wardrobe-sara-2026-12-11.json for a named closet */
export function backupFileName(now = new Date(), profile?: string) {
  const slug = (profile ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  const name = !slug || slug === 'my-closet' ? 'backup' : slug
  return `wardrobe-${name}-${now.toISOString().slice(0, 10)}.json`
}
