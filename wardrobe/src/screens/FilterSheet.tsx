import { useMemo } from 'react'
import { useItems } from '../data/hooks'
import { SEASONS } from '../data/types'
import { PALETTE } from '../lib/color'
import { activeFilterCount, applyFilter, type SortKey } from '../lib/filter'
import { useUI } from '../state/ui'
import { SegmentedControl } from '../ui/Controls'
import { Chips, ColorPicker, Section, Toggle } from '../ui/Form'
import { Sheet, SheetButton } from '../ui/Sheet'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function FilterSheet() {
  const { filterSheetOpen, setFilterSheetOpen, filter, setFilter, resetFilter } = useUI()
  const items = useItems()
  const close = () => setFilterSheetOpen(false)
  const count = useMemo(() => (items ? applyFilter(items, filter).length : 0), [items, filter])

  // Only offer colors something in the closet actually has (plus any already selected)
  const palette = useMemo(() => {
    const present = new Set(items?.flatMap((i) => i.colors))
    return PALETTE.filter((c) => present.has(c.hex) || filter.colors.includes(c.hex))
  }, [items, filter.colors])

  return (
    <Sheet
      open={filterSheetOpen}
      onClose={close}
      title="Filter"
      leading={
        <SheetButton onClick={resetFilter} disabled={activeFilterCount(filter) === 0 && filter.sort === 'recent'}>
          Reset
        </SheetButton>
      }
      trailing={null}
      footer={
        <button
          onClick={close}
          className="press w-full rounded-full bg-ink py-3.5 text-[17px] font-semibold text-on-ink tabular-nums"
        >
          {count === 0 ? 'No Matches' : `Show ${count} ${count === 1 ? 'Piece' : 'Pieces'}`}
        </button>
      }
    >
      <Section label="Sort by">
        <SegmentedControl<SortKey>
          value={filter.sort}
          onChange={(sort) => setFilter({ sort })}
          options={[
            { value: 'recent', label: 'Recent' },
            { value: 'name', label: 'Name' },
            { value: 'color', label: 'Color' },
          ]}
        />
      </Section>

      {palette.length > 0 && (
        <Section label="Colors">
          <ColorPicker
            palette={palette}
            selected={filter.colors}
            onToggle={(hex) => setFilter({ colors: toggle(filter.colors, hex) })}
          />
        </Section>
      )}

      <Section label="Seasons">
        <Chips
          options={SEASONS.map((s) => ({ value: s, label: cap(s) }))}
          selected={filter.seasons}
          onToggle={(s) => setFilter({ seasons: toggle(filter.seasons, s) })}
        />
      </Section>

      <div className="flex items-center justify-between rounded-[18px] bg-fill px-4 py-2.5">
        <span className="text-[17px]">Favorites Only</span>
        <Toggle on={filter.favoritesOnly} onChange={(favoritesOnly) => setFilter({ favoritesOnly })} label="Favorites only" />
      </div>
    </Sheet>
  )
}
