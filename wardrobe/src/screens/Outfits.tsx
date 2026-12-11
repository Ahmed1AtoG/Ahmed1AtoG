import { AnimatePresence, motion } from 'framer-motion'
import { useOutfitPieces } from '../data/hooks'
import type { Item, Outfit } from '../data/types'
import { useUI } from '../state/ui'
import { EmptyState, PrimaryButton } from '../ui/Controls'
import { OutfitCollage } from '../ui/OutfitCollage'
import { Screen } from '../ui/Screen'

function OutfitCard({ outfit, pieces, onOpen }: { outfit: Outfit; pieces: Item[]; onOpen: () => void }) {
  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      onClick={onOpen}
      className="press flex flex-col text-left"
    >
      <div className="tile w-full p-2.5">
        <OutfitCollage
          items={pieces}
          layers={outfit.mode === 'canvas' ? outfit.layers : undefined}
          figure={outfit.figure}
        />
      </div>
      <div className="px-1.5 pt-2">
        <div className="truncate text-[15px] leading-5 font-semibold">{outfit.name}</div>
        <div className="text-[13px] leading-[18px] text-label-2">
          {pieces.length} {pieces.length === 1 ? 'piece' : 'pieces'}
        </div>
      </div>
    </motion.button>
  )
}

export function OutfitsScreen({ hidden }: { hidden: boolean }) {
  const list = useOutfitPieces()
  const { setTab, selectOutfit } = useUI()
  const n = list?.length ?? 0

  return (
    <Screen title="Outfits" subtitle={n ? `${n} ${n === 1 ? 'look' : 'looks'}` : undefined} hidden={hidden}>
      {list && n === 0 && (
        <EmptyState
          icon="outfits"
          title="No outfits yet"
          message="Swipe through your tops, bottoms and shoes in Mix & Match, then save the looks you like."
          action={
            <PrimaryButton icon="sparkles" onClick={() => setTab('create')}>
              Create an Outfit
            </PrimaryButton>
          }
        />
      )}
      <motion.div layout className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {list?.map(({ outfit, pieces }) => (
            <OutfitCard key={outfit.id} outfit={outfit} pieces={pieces} onOpen={() => selectOutfit(outfit.id)} />
          ))}
        </AnimatePresence>
      </motion.div>
    </Screen>
  )
}
