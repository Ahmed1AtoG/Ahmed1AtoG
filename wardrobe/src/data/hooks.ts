import { useLiveQuery } from 'dexie-react-hooks'
import { repo } from './repository'

/** Live-updating lists: re-render automatically whenever the DB changes. */
export const useItems = () => useLiveQuery(() => repo.listItems(), [])
export const useOutfits = () => useLiveQuery(() => repo.listOutfits(), [])
