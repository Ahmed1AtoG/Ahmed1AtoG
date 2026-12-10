import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Tab = 'closet' | 'outfits' | 'create' | 'settings'
export type ThemePref = 'system' | 'light' | 'dark'

interface UIState {
  tab: Tab
  theme: ThemePref
  addSheetOpen: boolean
  setTab: (tab: Tab) => void
  setTheme: (theme: ThemePref) => void
  setAddSheetOpen: (open: boolean) => void
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      tab: 'closet',
      theme: 'system',
      addSheetOpen: false,
      setTab: (tab) => set({ tab }),
      setTheme: (theme) => set({ theme }),
      setAddSheetOpen: (addSheetOpen) => set({ addSheetOpen }),
    }),
    {
      name: 'wardrobe-ui',
      partialize: (s) => ({ tab: s.tab, theme: s.theme }),
    },
  ),
)
