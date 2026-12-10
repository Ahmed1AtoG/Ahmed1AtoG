import { SEASONS } from '../data/types'
import type { SortKey } from '../lib/filter'
import { useUI } from '../state/ui'
import { SegmentedControl } from '../ui/Controls'
import { Chips, ColorPicker, Section, Toggle } from '../ui/Form'
import { Sheet, SheetButton } from '../ui/Sheet'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function FilterSheet() {
  const { filterSheetOpen, setFilterSheetOpen, filter, setFilter, resetFilter } = useUI()

  return (
    <Sheet
      open={filterSheetOpen}
      onClose={() => setFilterSheetOpen(false)}
      title="Filter"
      leading={<SheetButton onClick={resetFilter}>Reset</SheetButton>}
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

      <Section label="Colors">
        <ColorPicker selected={filter.colors} onToggle={(hex) => setFilter({ colors: toggle(filter.colors, hex) })} />
      </Section>

      <Section label="Seasons">
        <Chips
          options={SEASONS.map((s) => ({ value: s, label: cap(s) }))}
          selected={filter.seasons}
          onToggle={(s) => setFilter({ seasons: toggle(filter.seasons, s) })}
        />
      </Section>

      <div className="flex items-center justify-between rounded-[14px] bg-fill px-4 py-2.5">
        <span className="text-[17px]">Favorites Only</span>
        <Toggle on={filter.favoritesOnly} onChange={(favoritesOnly) => setFilter({ favoritesOnly })} label="Favorites only" />
      </div>
    </Sheet>
  )
}
