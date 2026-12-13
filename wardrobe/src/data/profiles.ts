import { useSyncExternalStore } from 'react'

/**
 * Profiles: separate closets on one device (say, one per person). Each has
 * its own database and its own builder and canvas state; theme and weather
 * are shared. The list lives in localStorage so the right database can be
 * opened before anything renders. Switching reloads the app, so every
 * screen and store starts cleanly on the new closet.
 */
export interface Profile {
  id: string
  name: string
  createdAt: number
  /** When this closet was last backed up */
  lastBackupAt: number | null
}

interface ProfilesState {
  profiles: Profile[]
  activeId: string
}

const KEY = 'wardrobe-profiles'
/** The first closet keeps the original database name, so existing data stays where it is */
export const DEFAULT_ID = 'default'

function defaults(): ProfilesState {
  // Carry over the last-backup date the app kept before profiles existed
  let lastBackupAt: number | null = null
  try {
    lastBackupAt = JSON.parse(localStorage.getItem('wardrobe-ui') ?? '{}')?.state?.lastBackupAt ?? null
  } catch {
    // ignore
  }
  return { profiles: [{ id: DEFAULT_ID, name: 'My Closet', createdAt: 0, lastBackupAt }], activeId: DEFAULT_ID }
}

function read(): ProfilesState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as ProfilesState | null
    if (s?.profiles?.length && s.profiles.some((p) => p.id === s.activeId)) return s
  } catch {
    // fall through to defaults
  }
  return defaults()
}

let state: ProfilesState = typeof localStorage === 'undefined' ? defaults() : read()
const listeners = new Set<() => void>()

function write(next: ProfilesState) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

export const dbNameFor = (id: string) => (id === DEFAULT_ID ? 'wardrobe' : `wardrobe-${id}`)
/** Suffix for per-closet localStorage keys */
export const storageSuffix = (id: string) => (id === DEFAULT_ID ? '' : `-${id}`)

export const activeProfileId = () => state.activeId
export const activeProfile = () => state.profiles.find((p) => p.id === state.activeId)!

export function useProfiles(): ProfilesState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export function addProfile(name: string): Profile {
  const p: Profile = {
    id: crypto.randomUUID().slice(0, 8),
    name: name.trim() || 'New Closet',
    createdAt: Date.now(),
    lastBackupAt: null,
  }
  write({ ...state, profiles: [...state.profiles, p] })
  return p
}

export function renameProfile(id: string, name: string) {
  if (!name.trim()) return
  write({ ...state, profiles: state.profiles.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)) })
}

export function markBackedUp(id: string, at = Date.now()) {
  write({ ...state, profiles: state.profiles.map((p) => (p.id === id ? { ...p, lastBackupAt: at } : p)) })
}

/** Opens another closet. The app reloads into it. */
export function switchProfile(id: string, reload = () => window.location.reload()) {
  if (id === state.activeId || !state.profiles.some((p) => p.id === id)) return
  write({ ...state, activeId: id })
  reload()
}

/** Deletes a closet that isn't open, with everything in it. */
export async function deleteProfile(id: string) {
  if (id === state.activeId || id === DEFAULT_ID) throw new Error("This closet can't be deleted")
  write({ ...state, profiles: state.profiles.filter((p) => p.id !== id) })
  for (const k of ['wardrobe-builder', 'wardrobe-canvas', 'wardrobe-backup-snooze']) localStorage.removeItem(k + storageSuffix(id))
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase(dbNameFor(id))
    r.onsuccess = r.onerror = r.onblocked = () => res()
  })
}
