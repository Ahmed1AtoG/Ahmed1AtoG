import { useState } from 'react'
import { useItems } from '../data/hooks'
import { CATEGORIES, type Category } from '../data/types'
import { useUI } from '../state/ui'
import { EmptyState, PrimaryButton } from '../ui/Controls'
import { Icon } from '../ui/Icon'
import { Screen } from '../ui/Screen'

const LABEL: Record<Category, string> = {
  top: 'Tops',
  bottom: 'Bottoms',
  dress: 'Dresses',
  outerwear: 'Outerwear',
  shoes: 'Shoes',
  accessory: 'Accessories',
  bag: 'Bags',
}

export function ClosetScreen({ hidden }: { hidden: boolean }) {
  const items = useItems()
  const setAddSheetOpen = useUI((s) => s.setAddSheetOpen)
  const [filter, setFilter] = useState<Category | 'all'>('all')

  const header = (
    <div className="mb-4 space-y-3">
      <label className="flex items-center gap-2 rounded-[12px] bg-fill px-3 py-[9px] text-label-2">
        <Icon name="search" size={18} />
        <input
          placeholder="Search clothes, brands, colors"
          className="w-full bg-transparent text-[17px] text-label outline-none placeholder:text-label-2"
        />
      </label>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {(['all', ...CATEGORIES] as const).map((c) => {
          const active = filter === c
          return (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`press shrink-0 rounded-full px-4 py-[7px] text-[15px] font-medium transition-colors ${
                active ? 'bg-label text-bg' : 'glass'
              }`}
            >
              {c === 'all' ? 'All' : LABEL[c]}
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <Screen title="Closet" header={header} hidden={hidden}>
      {items && items.length === 0 && (
        <EmptyState
          icon="hanger"
          title="Your closet is empty"
          message="Snap a photo of a piece of clothing. We'll lift it off the background so it looks great in outfits."
          action={
            <PrimaryButton icon="camera" onClick={() => setAddSheetOpen(true)}>
              Add First Item
            </PrimaryButton>
          }
        />
      )}
    </Screen>
  )
}
