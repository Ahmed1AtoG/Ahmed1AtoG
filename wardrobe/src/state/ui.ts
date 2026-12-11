import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { EMPTY_FILTER, type ItemFilter } from '../lib/filter'

export type Tab = 'closet' | 'outfits' | 'create' | 'calendar' | 'settings'
export type ThemePref = 'system' | 'light' | 'dark'

export interface Toast {
  text: string
  /** Problems get a warning icon instead of a check */
  error?: boolean
  /** Optional action button, e.g. "View" */
  action?: { label: string; run: () => void }
}

interface UIState {
  tab: Tab
  theme: ThemePref
  addSheetOpen: boolean
  filterSheetOpen: boolean
  /** Item shown in the detail sheet */
  selectedItemId: string | null
  /** Outfit shown in the outfit sheet */
  selectedOutfitId: string | null
  /** Day open in the calendar's day sheet (YYYY-MM-DD) */
  calendarDay: string | null
  toast: Toast | null
  /** Which builder the Create tab shows */
  createMode: 'rows' | 'canvas'
  /** When the last backup file was made, to remind the user */
  lastBackupAt: number | null
  filter: ItemFilter
  setTab: (tab: Tab) => void
  setTheme: (theme: ThemePref) => void
  setAddSheetOpen: (open: boolean) => void
  setFilterSheetOpen: (open: boolean) => void
  selectItem: (id: string | null) => void
  selectOutfit: (id: string | null) => void
  openDay: (day: string | null) => void
  showToast: (toast: Toast | null) => void
  setLastBackupAt: (t: number) => void
  setCreateMode: (m: 'rows' | 'canvas') => void
  setFilter: (patch: Partial<ItemFilter>) => void
  resetFilter: () => void
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      tab: 'closet',
      theme: 'system',
      addSheetOpen: false,
      filterSheetOpen: false,
      selectedItemId: null,
      selectedOutfitId: null,
      calendarDay: null,
      toast: null,
      lastBackupAt: null,
      createMode: 'rows',
      filter: EMPTY_FILTER,
      setTab: (tab) => set({ tab }),
      setTheme: (theme) => set({ theme }),
      setAddSheetOpen: (addSheetOpen) => set({ addSheetOpen }),
      setFilterSheetOpen: (filterSheetOpen) => set({ filterSheetOpen }),
      selectItem: (selectedItemId) => set({ selectedItemId }),
      selectOutfit: (selectedOutfitId) => set({ selectedOutfitId }),
      openDay: (calendarDay) => set({ calendarDay }),
      showToast: (toast) => set({ toast }),
      setLastBackupAt: (lastBackupAt) => set({ lastBackupAt }),
      setCreateMode: (createMode) => set({ createMode }),
      setFilter: (patch) => set((s) => ({ filter: { ...s.filter, ...patch } })),
      resetFilter: () => set((s) => ({ filter: { ...EMPTY_FILTER, query: s.filter.query, category: s.filter.category } })),
    }),
    {
      name: 'wardrobe-ui',
      partialize: (s) => ({ tab: s.tab, theme: s.theme, lastBackupAt: s.lastBackupAt, createMode: s.createMode }),
    },
  ),
)
