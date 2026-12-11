import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { activeProfileId, storageSuffix } from '../data/profiles'
import type { Category, Item } from '../data/types'

/** Rows stack top to bottom the way pieces sit on a body. */
export const ROW_ORDER: Category[] = ['accessory', 'outerwear', 'top', 'dress', 'bottom', 'shoes', 'bag']

const byBody = (rows: Category[]) => ROW_ORDER.filter((c) => rows.includes(c))

/** A sensible first set of rows for whatever the closet holds. */
export function defaultRows(items: Pick<Item, 'category'>[]): Category[] {
  const has = (c: Category) => items.some((i) => i.category === c)
  if (has('top') && has('bottom')) return byBody(['top', 'bottom', ...(has('shoes') ? (['shoes'] as const) : [])])
  if (has('dress')) return byBody(['dress', ...(has('shoes') ? (['shoes'] as const) : [])])
  return ROW_ORDER.filter(has).slice(0, 3)
}

/** A dress replaces the top and bottom rows, and the other way round. */
export function rowsWith(rows: Category[], c: Category): Category[] {
  let next = rows.includes(c) ? rows : [...rows, c]
  if (c === 'dress') next = next.filter((r) => r !== 'top' && r !== 'bottom')
  if (c === 'top' || c === 'bottom') next = next.filter((r) => r !== 'dress')
  return byBody(next)
}

interface BuilderState {
  /** null until the user (or a default) picks rows */
  rows: Category[] | null
  picks: Partial<Record<Category, string>>
  locked: Category[]
  setRows: (rows: Category[]) => void
  pick: (c: Category, itemId: string) => void
  setPicks: (picks: Partial<Record<Category, string>>) => void
  toggleLock: (c: Category) => void
  /** Bring an item into the builder: show its row, select it and lock it */
  styleWith: (item: Pick<Item, 'id' | 'category'>, current: Category[]) => void
  /** Load a saved outfit's pieces */
  load: (items: Pick<Item, 'id' | 'category'>[]) => void
}

export const useBuilder = create<BuilderState>()(
  persist(
    (set) => ({
      rows: null,
      picks: {},
      locked: [],
      setRows: (rows) => set({ rows: byBody(rows) }),
      pick: (c, itemId) => set((s) => (s.picks[c] === itemId ? s : { picks: { ...s.picks, [c]: itemId } })),
      setPicks: (picks) => set((s) => ({ picks: { ...s.picks, ...picks } })),
      toggleLock: (c) =>
        set((s) => ({ locked: s.locked.includes(c) ? s.locked.filter((x) => x !== c) : [...s.locked, c] })),
      // Building around a piece: its row is locked so shuffling keeps it
      styleWith: (item, current) =>
        set((s) => ({
          rows: rowsWith(current, item.category),
          picks: { ...s.picks, [item.category]: item.id },
          locked: [...s.locked.filter((c) => c !== item.category), item.category],
        })),
      load: (items) =>
        set((s) => {
          const picks = { ...s.picks }
          for (const i of items) picks[i.category] = i.id
          return { rows: byBody([...new Set(items.map((i) => i.category))]), picks, locked: [] }
        }),
    }),
    { name: 'wardrobe-builder' + storageSuffix(activeProfileId()) },
  ),
)
