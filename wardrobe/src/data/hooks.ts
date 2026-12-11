import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { repo } from './repository'
import type { Item } from './types'

/** Live-updating lists: re-render automatically whenever the DB changes. */
export const useItems = () => useLiveQuery(() => repo.listItems(), [])
export const useOutfits = () => useLiveQuery(() => repo.listOutfits(), [])
export const useWears = () => useLiveQuery(() => repo.listWears(), [])

/** Outfits with their live pieces; pieces deleted from the closet drop out. */
export function useOutfitPieces() {
  const items = useItems()
  const outfits = useOutfits()
  return useMemo(() => {
    if (!items || !outfits) return undefined
    const byId = new Map(items.map((i) => [i.id, i]))
    return outfits.map((o) => ({ outfit: o, pieces: o.itemIds.map((id) => byId.get(id)).filter((i): i is Item => !!i) }))
  }, [items, outfits])
}
