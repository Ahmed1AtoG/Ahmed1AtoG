import { AnimatePresence, motion } from 'framer-motion'
import { useMemo } from 'react'
import { useItems } from '../data/hooks'
import { CATEGORIES, type Item } from '../data/types'
import { activeFilterCount, applyFilter, CATEGORY_LABEL } from '../lib/filter'
import { useUI } from '../state/ui'
import { EmptyState, PrimaryButton } from '../ui/Controls'
import { ColorDots } from '../ui/Form'
import { Icon } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'
import { Screen } from '../ui/Screen'

function ItemCard({ item, onOpen }: { item: Item; onOpen: () => void }) {
  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      onClick={onOpen}
      aria-label={item.name}
      className="press glass flex flex-col overflow-hidden rounded-[var(--radius-card)] text-left"
    >
      <div className="relative flex aspect-[4/5] w-full items-center justify-center">
        <ItemImage item={item} className={item.cutout ? 'h-[82%] w-[82%]' : 'h-full w-full'} />
        {item.favorite && (
          <Icon name="heartFill" size={18} className="absolute top-2.5 right-2.5 text-[#ff2d55]" />
        )}
      </div>
      <div className="px-3 pt-1 pb-3">
        <div className="truncate text-[15px] font-semibold">{item.name}</div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="truncate text-[13px] text-label-2">{item.brand ?? CATEGORY_LABEL[item.category].one}</span>
          <ColorDots colors={item.colors.slice(0, 3)} />
        </div>
      </div>
    </motion.button>
  )
}

export function ClosetScreen({ hidden }: { hidden: boolean }) {
  const items = useItems()
  const { setAddSheetOpen, filter, setFilter, setFilterSheetOpen, selectItem, resetFilter } = useUI()
  const shown = useMemo(() => (items ? applyFilter(items, filter) : []), [items, filter])
  const presentCategories = useMemo(() => CATEGORIES.filter((c) => items?.some((i) => i.category === c)), [items])
  const nFilters = activeFilterCount(filter)
  const hasItems = !!items && items.length > 0

  const header = hasItems && (
    <div className="mb-4 space-y-3">
      <div className="flex gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-[12px] bg-fill px-3 py-[9px] text-label-2">
          <Icon name="search" size={18} />
          <input
            type="search"
            aria-label="Search"
            value={filter.query}
            onChange={(e) => setFilter({ query: e.target.value })}
            placeholder="Search clothes, brands, colors"
            className="w-full bg-transparent text-[17px] text-label outline-none placeholder:text-label-2"
          />
        </label>
        <button
          aria-label="Filters"
          onClick={() => setFilterSheetOpen(true)}
          className={`press relative flex w-11 items-center justify-center rounded-[12px] ${
            nFilters ? 'bg-tint text-white' : 'bg-fill text-label'
          }`}
        >
          <Icon name="filter" size={20} strokeWidth={2.2} />
          {nFilters > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[12px] font-bold text-white">
              {nFilters}
            </span>
          )}
        </button>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {(['all', ...presentCategories] as const).map((c) => {
          const active = filter.category === c
          const count = c === 'all' ? items!.length : items!.filter((i) => i.category === c).length
          return (
            <button
              key={c}
              onClick={() => setFilter({ category: c })}
              className={`press flex shrink-0 items-center gap-1.5 rounded-full px-4 py-[7px] text-[15px] font-medium transition-colors ${
                active ? 'bg-label text-bg' : 'glass'
              }`}
            >
              {c === 'all' ? 'All' : CATEGORY_LABEL[c].many}
              <span className={active ? 'opacity-60' : 'text-label-2'}>{count}</span>
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <Screen title="Closet" header={header} hidden={hidden}>
      {items && !hasItems && (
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

      {hasItems && shown.length === 0 && (
        <div className="flex flex-col items-center pt-16 text-center">
          <Icon name="search" size={40} className="mb-3 text-label-3" />
          <p className="mb-4 text-[17px] text-label-2">No items match.</p>
          <button
            className="press font-semibold text-tint"
            onClick={() => {
              resetFilter()
              setFilter({ query: '', category: 'all' })
            }}
          >
            Clear Filters
          </button>
        </div>
      )}

      <motion.div layout className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {shown.map((item) => (
            <ItemCard key={item.id} item={item} onOpen={() => selectItem(item.id)} />
          ))}
        </AnimatePresence>
      </motion.div>
    </Screen>
  )
}
