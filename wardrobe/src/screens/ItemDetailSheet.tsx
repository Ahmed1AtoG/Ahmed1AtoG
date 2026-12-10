import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { repo } from '../data/repository'
import type { Item } from '../data/types'
import { CATEGORY_LABEL } from '../lib/filter'
import { useUI } from '../state/ui'
import { ColorDots } from '../ui/Form'
import { Icon } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'
import { Sheet, SheetButton } from '../ui/Sheet'
import { draftFromItem, draftIsValid, ItemFields, useItemDraft } from './ItemFields'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

function Editor({ item, onDone }: { item: Item; onDone: () => void }) {
  const { draft, update } = useItemDraft(draftFromItem(item))
  const save = async () => {
    await repo.updateItem(item.id, {
      name: draft.name.trim(),
      category: draft.category!,
      colors: draft.colors,
      seasons: draft.seasons,
      brand: draft.brand.trim() || null,
    })
    onDone()
  }
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <SheetButton onClick={onDone}>Cancel</SheetButton>
        <SheetButton prominent onClick={save} disabled={!draftIsValid(draft)}>
          Save
        </SheetButton>
      </div>
      <ItemFields draft={draft} update={update} />
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <span className="text-[17px]">{label}</span>
      <span className="text-right text-[17px] text-label-2">{children}</span>
    </div>
  )
}

export function ItemDetailSheet() {
  const { selectedItemId, selectItem } = useUI()
  const item = useLiveQuery(async () => (selectedItemId ? repo.getItem(selectedItemId) : undefined), [selectedItemId])
  const usedIn = useLiveQuery(
    async () =>
      selectedItemId
        ? (await repo.db.outfits.where('itemIds').equals(selectedItemId).toArray()).filter((o) => !o.deletedAt).length
        : 0,
    [selectedItemId],
  )
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    setEditing(false)
    setConfirmDelete(false)
  }, [selectedItemId])

  useEffect(() => {
    if (!confirmDelete) return
    const t = setTimeout(() => setConfirmDelete(false), 3000)
    return () => clearTimeout(t)
  }, [confirmDelete])

  const close = () => selectItem(null)

  const remove = async () => {
    if (!item) return
    if (!confirmDelete) return setConfirmDelete(true)
    await repo.deleteItem(item.id)
    close()
  }

  return (
    <Sheet
      open={!!selectedItemId && !!item}
      onClose={close}
      label={item?.name}
      title={editing ? 'Edit Item' : undefined}
      trailing={editing ? null : undefined}
    >
      {item &&
        (editing ? (
          <Editor item={item} onDone={() => setEditing(false)} />
        ) : (
          <div>
            <div className="relative mx-auto mb-4 flex aspect-square w-full max-w-[320px] items-center justify-center overflow-hidden rounded-[var(--radius-card)] bg-fill">
              <ItemImage item={item} className={item.cutout ? 'h-[86%] w-[86%]' : 'h-full w-full'} />
              <button
                aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
                onClick={() => repo.updateItem(item.id, { favorite: !item.favorite })}
                className="glass press absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full"
              >
                <Icon
                  name={item.favorite ? 'heartFill' : 'heart'}
                  size={22}
                  className={item.favorite ? 'text-[#ff2d55]' : ''}
                />
              </button>
            </div>

            <h2 className="text-[28px] leading-tight font-bold tracking-tight">{item.name}</h2>
            <p className="mb-4 text-[15px] text-label-2">
              {[item.brand, CATEGORY_LABEL[item.category].one].filter(Boolean).join(' · ')}
            </p>

            <div className="mb-4 overflow-hidden rounded-[var(--radius-card)] bg-fill [&>*+*]:border-t [&>*+*]:border-separator">
              <Row label="Colors">
                {item.colors.length ? (
                  <span className="inline-flex justify-end">
                    <ColorDots colors={item.colors} withNames />
                  </span>
                ) : (
                  '—'
                )}
              </Row>
              <Row label="Seasons">{item.seasons.length ? item.seasons.map(cap).join(', ') : 'All year'}</Row>
              <Row label="Used in">
                {usedIn ?? 0} {usedIn === 1 ? 'outfit' : 'outfits'}
              </Row>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setEditing(true)}
                className="press flex flex-1 items-center justify-center gap-2 rounded-[14px] bg-fill py-3 text-[17px] font-semibold text-tint"
              >
                <Icon name="pencil" size={20} /> Edit
              </button>
              <button
                onClick={remove}
                className={`press flex flex-1 items-center justify-center gap-2 rounded-[14px] py-3 text-[17px] font-semibold transition-colors ${
                  confirmDelete ? 'bg-danger text-white' : 'bg-fill text-danger'
                }`}
              >
                <Icon name="trash" size={20} /> {confirmDelete ? 'Confirm Delete' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
    </Sheet>
  )
}
