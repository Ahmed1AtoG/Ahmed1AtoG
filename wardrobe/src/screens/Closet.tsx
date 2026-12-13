import { useProfiles } from '../data/profiles'
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo } from 'react'
import { useItems } from '../data/hooks'
import { CATEGORIES } from '../data/types'
import { activeFilterCount, applyFilter, CATEGORY_LABEL } from '../lib/filter'
import { useUI } from '../state/ui'
import { EmptyState, PrimaryButton } from '../ui/Controls'
import { BackupReminder } from '../ui/BackupReminder'
import { Icon } from '../ui/Icon'
import { ItemTile } from '../ui/ItemTile'
import { Screen } from '../ui/Screen'

const pieces = (n: number) => `${n} ${n === 1 ? 'piece' : 'pieces'}`

export function ClosetScreen({ hidden }: { hidden: boolean }) {
  // With more than one closet on the device, say whose this is
  const { profiles, activeId } = useProfiles()
  const items = useItems()
  const { setAddSheetOpen, filter, setFilter, setFilterSheetOpen, selectItem, resetFilter } = useUI()
  const shown = useMemo(() => (items ? applyFilter(items, filter) : []), [items, filter])
  const presentCategories = useMemo(() => CATEGORIES.filter((c) => items?.some((i) => i.category === c)), [items])
  const nFilters = activeFilterCount(filter)
  const hasItems = !!items && items.length > 0
  const narrowed = hasItems && shown.length !== items.length

  const clearAll = () => {
    resetFilter()
    setFilter({ query: '', category: 'all' })
  }

  const header = hasItems && (
    <div className="mb-5 space-y-3">
      <BackupReminder />
      <div className="flex gap-2">
        <label className="glass flex flex-1 items-center gap-2 rounded-full px-3.5 py-[9px] text-label-2">
          <Icon name="search" size={18} />
          <input
            type="search"
            aria-label="Search"
            value={filter.query}
            onChange={(e) => setFilter({ query: e.target.value })}
            placeholder="Search your closet"
            className="w-full bg-transparent text-[17px] text-label outline-none placeholder:text-label-2"
          />
        </label>
        <button
          aria-label={nFilters ? `Filters, ${nFilters} on` : 'Filters'}
          onClick={() => setFilterSheetOpen(true)}
          className={`press relative flex w-[44px] items-center justify-center rounded-full ${
            nFilters ? 'bg-ink text-on-ink' : 'glass text-label'
          }`}
        >
          <Icon name="filter" size={20} strokeWidth={2.2} />
          {nFilters > 0 && (
            <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white">
              {nFilters}
            </span>
          )}
        </button>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
        {(['all', ...presentCategories] as const).map((c) => {
          const active = filter.category === c
          const count = c === 'all' ? items!.length : items!.filter((i) => i.category === c).length
          return (
            <button
              key={c}
              aria-pressed={active}
              onClick={() => setFilter({ category: c })}
              className={`press flex shrink-0 items-center gap-1.5 rounded-full px-4 py-[7px] text-[15px] font-semibold transition-colors ${
                active ? 'bg-ink text-on-ink' : 'glass'
              }`}
            >
              {c === 'all' ? 'All' : CATEGORY_LABEL[c].many}
              <span className={`font-normal tabular-nums ${active ? 'opacity-60' : 'text-label-2'}`}>{count}</span>
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <Screen
      title={profiles.length > 1 ? (profiles.find((p) => p.id === activeId)?.name ?? 'Closet') : 'Closet'}
      subtitle={hasItems ? (narrowed ? `${shown.length} of ${pieces(items.length)}` : pieces(items.length)) : undefined}
      header={header}
      hidden={hidden}
    >
      {items && !hasItems && (
        <EmptyState
          icon="hanger"
          title="Your closet is empty"
          message="Photograph a piece of clothing. It's lifted off the background on your device, ready to mix into outfits."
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
          <p className="mb-1 text-[17px] font-semibold">Nothing matches</p>
          <p className="mb-5 text-[15px] text-label-2">Try another word, or clear the filters.</p>
          <button className="press rounded-full bg-fill px-5 py-2.5 text-[15px] font-semibold" onClick={clearAll}>
            Clear Filters
          </button>
        </div>
      )}

      <motion.div layout className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {shown.map((item) => (
            <ItemTile key={item.id} item={item} onOpen={() => selectItem(item.id)} />
          ))}
        </AnimatePresence>
      </motion.div>
    </Screen>
  )
}
