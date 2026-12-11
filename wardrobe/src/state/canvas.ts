import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CanvasLayer, Category } from '../data/types'
import { activeProfileId, storageSuffix } from '../data/profiles'
import { newLayer, normalizeZ, restack } from '../lib/canvas'

const HISTORY = 40

interface CanvasState {
  layers: CanvasLayer[]
  selectedId: string | null
  /** Saved outfit being edited; Save updates it instead of making a new one */
  editingOutfitId: string | null
  /** Dress pieces on a mannequin instead of laying them out flat */
  figure: boolean
  setFigure: (on: boolean) => void
  /** Earlier layer states for Undo (not persisted) */
  past: CanvasLayer[][]
  select: (id: string | null) => void
  /** Record the current state before a change, so Undo can return to it */
  checkpoint: () => void
  /** Live update during a gesture (call checkpoint when the gesture starts) */
  update: (layer: CanvasLayer) => void
  /** Adds a piece, at `place` when given (see placeNew), else at its spot on the body */
  add: (itemId: string, place?: CanvasLayer, category?: Category) => void
  /** Replace every layer at once (one Undo step), selecting `selectedId` */
  replace: (layers: CanvasLayer[], selectedId: string | null) => void
  remove: (itemId: string) => void
  restack: (itemId: string, dir: 1 | -1) => void
  undo: () => void
  clear: () => void
  load: (layers: CanvasLayer[], outfitId: string | null, figure?: boolean) => void
  /** Drop layers whose pieces were deleted from the closet */
  prune: (liveIds: Set<string>) => void
}

export const useCanvas = create<CanvasState>()(
  persist(
    (set, get) => {
      const change = (layers: CanvasLayer[], extra: Partial<CanvasState> = {}) =>
        set((s) => ({ past: [...s.past, s.layers].slice(-HISTORY), layers, ...extra }))
      return {
        layers: [],
        selectedId: null,
        editingOutfitId: null,
        figure: true,
        past: [],
        setFigure: (figure) => set({ figure }),
        replace: (layers, selectedId) => change(layers, { selectedId }),
        select: (selectedId) => set({ selectedId }),
        checkpoint: () => set((s) => ({ past: [...s.past, s.layers].slice(-HISTORY) })),
        update: (layer) => set((s) => ({ layers: s.layers.map((l) => (l.itemId === layer.itemId ? layer : l)) })),
        add: (itemId, place, category) => {
          const { layers } = get()
          if (layers.some((l) => l.itemId === itemId)) return set({ selectedId: itemId })
          change([...layers, place ?? newLayer(layers, itemId, 1, category)], { selectedId: itemId })
        },
        remove: (itemId) =>
          change(normalizeZ(get().layers.filter((l) => l.itemId !== itemId)), {
            selectedId: get().selectedId === itemId ? null : get().selectedId,
          }),
        restack: (itemId, dir) => change(restack(get().layers, itemId, dir)),
        undo: () =>
          set((s) => {
            if (!s.past.length) return s
            const layers = s.past[s.past.length - 1]
            return {
              layers,
              past: s.past.slice(0, -1),
              selectedId: layers.some((l) => l.itemId === s.selectedId) ? s.selectedId : null,
            }
          }),
        clear: () => change([], { selectedId: null, editingOutfitId: null }),
        load: (layers, editingOutfitId, figure) =>
          set((s) => ({
            layers: normalizeZ(layers),
            editingOutfitId,
            selectedId: null,
            past: [],
            figure: figure ?? s.figure,
          })),
        prune: (live) => {
          const { layers } = get()
          if (layers.every((l) => live.has(l.itemId))) return
          set({ layers: normalizeZ(layers.filter((l) => live.has(l.itemId))) })
        },
      }
    },
    {
      name: 'wardrobe-canvas' + storageSuffix(activeProfileId()),
      partialize: (s) => ({ layers: s.layers, editingOutfitId: s.editingOutfitId, figure: s.figure }),
    },
  ),
)
