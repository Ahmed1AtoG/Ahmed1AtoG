import { useState } from 'react'
import { CATEGORIES, type Category, type Item, type Season, SEASONS } from '../data/types'
import { CATEGORY_LABEL, suggestName } from '../lib/filter'
import { parsePrice } from '../lib/price'
import { Chips, ColorPicker, Section, TextField } from '../ui/Form'

export interface ItemDraft {
  name: string
  /** True once the user typed a name, so we stop auto-suggesting */
  nameTouched: boolean
  category: Category | null
  colors: string[]
  seasons: Season[]
  brand: string
  /** As typed; see parsePrice */
  price: string
}

export function draftFromItem(item: Item): ItemDraft {
  return {
    name: item.name,
    nameTouched: true,
    category: item.category,
    colors: item.colors,
    seasons: item.seasons,
    brand: item.brand ?? '',
    price: item.price != null ? String(item.price) : '',
  }
}

export function useItemDraft(initial: ItemDraft) {
  const [draft, setDraft] = useState(initial)

  const update = (patch: Partial<ItemDraft>) =>
    setDraft((d) => {
      const next = { ...d, ...patch }
      if (!next.nameTouched && next.category) next.name = suggestName(next.colors, next.category)
      return next
    })

  return { draft, update, setDraft }
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function ItemFields({ draft, update }: { draft: ItemDraft; update: (p: Partial<ItemDraft>) => void }) {
  return (
    <div>
      <Section label="Category">
        <Chips
          options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c].one }))}
          selected={draft.category ? [draft.category] : []}
          onToggle={(c) => update({ category: c })}
        />
      </Section>

      <Section label="Name">
        <TextField
          label="Name"
          value={draft.name}
          placeholder="e.g. White Oxford Shirt"
          onChange={(name) => update({ name, nameTouched: true })}
        />
      </Section>

      <Section label="Colors">
        <ColorPicker selected={draft.colors} onToggle={(hex) => update({ colors: toggle(draft.colors, hex) })} />
      </Section>

      <Section label="Seasons">
        <Chips
          options={SEASONS.map((s) => ({ value: s, label: cap(s) }))}
          selected={draft.seasons}
          onToggle={(s) => update({ seasons: toggle(draft.seasons, s) })}
        />
      </Section>

      <Section label="Brand">
        <TextField label="Brand" value={draft.brand} placeholder="Optional" onChange={(brand) => update({ brand })} />
      </Section>

      <Section label="Price">
        <TextField
          label="Price"
          inputMode="decimal"
          value={draft.price}
          placeholder="Optional, for cost per wear"
          onChange={(price) => update({ price })}
        />
      </Section>
    </div>
  )
}

export const draftIsValid = (d: ItemDraft) =>
  d.category !== null && d.name.trim().length > 0 && (d.price.trim() === '' || parsePrice(d.price) !== null)
