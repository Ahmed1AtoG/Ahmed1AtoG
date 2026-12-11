import { AnimatePresence } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useItems, useWears } from '../data/hooks'
import { repo } from '../data/repository'
import type { Item } from '../data/types'
import { CATEGORY_LABEL } from '../lib/filter'
import { lastWornLabel } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { defaultRows, useBuilder } from '../state/builder'
import { useUI } from '../state/ui'
import { ColorDots } from '../ui/Form'
import { Icon } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'
import { Sheet, SheetButton } from '../ui/Sheet'
import { CutoutEditor } from './CutoutEditor'
import { draftFromItem, draftIsValid, ItemFields, useItemDraft } from './ItemFields'
import { parsePrice } from '../lib/price'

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
      price: parsePrice(draft.price),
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
    <div className="flex items-center justify-between gap-4 px-4 py-[11px]">
      <span className="text-[17px]">{label}</span>
      <span className="text-right text-[17px] text-label-2">{children}</span>
    </div>
  )
}

export function ItemDetailSheet() {
  const { selectedItemId, selectItem, setTab } = useUI()
  const allItems = useItems()
  const item = useLiveQuery(async () => (selectedItemId ? repo.getItem(selectedItemId) : undefined), [selectedItemId])
  const wears = useWears()
  const today = useToday()
  const worn = (wears ?? []).filter((w) => w.date <= today && w.itemIds.includes(selectedItemId ?? ''))
  const lastWorn = worn.length ? worn[worn.length - 1].date : null
  const usedIn = useLiveQuery(
    async () =>
      selectedItemId
        ? (await repo.db.outfits.where('itemIds').equals(selectedItemId).toArray()).filter((o) => !o.deletedAt).length
        : 0,
    [selectedItemId],
  )
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [touchUp, setTouchUp] = useState(false)

  useEffect(() => {
    setEditing(false)
    setConfirmDelete(false)
    setTouchUp(false)
  }, [selectedItemId])

  useEffect(() => {
    if (!confirmDelete) return
    const t = setTimeout(() => setConfirmDelete(false), 3000)
    return () => clearTimeout(t)
  }, [confirmDelete])

  const close = () => selectItem(null)

  const styleIt = () => {
    if (!item) return
    const builder = useBuilder.getState()
    builder.styleWith(item, builder.rows ?? defaultRows(allItems ?? []))
    close()
    setTab('create')
  }

  const remove = async () => {
    if (!item) return
    if (!confirmDelete) return setConfirmDelete(true)
    await repo.deleteItem(item.id)
    close()
  }

  return (
    <>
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
              <div
                className={`tile mx-auto mb-4 flex aspect-square w-full max-w-[260px] items-center justify-center overflow-hidden ${item.cutout ? 'tile-floor' : ''}`}
              >
                <ItemImage
                  item={item}
                  className={item.cutout ? 'relative z-[1] h-[78%] w-[78%] -translate-y-[3%]' : 'h-full w-full'}
                />
                <button
                  aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
                  aria-pressed={item.favorite}
                  onClick={() => repo.updateItem(item.id, { favorite: !item.favorite })}
                  className="glass press absolute top-3 right-3 z-[2] flex h-10 w-10 items-center justify-center rounded-full"
                >
                  <Icon
                    name={item.favorite ? 'heartFill' : 'heart'}
                    size={22}
                    className={item.favorite ? 'text-[#ff2d55]' : ''}
                  />
                </button>
              </div>

              <h2 className="text-[28px] leading-tight font-bold tracking-tight">{item.name}</h2>
              <p className="mb-5 text-[15px] text-label-2">
                {item.brand
                  ? `${CATEGORY_LABEL[item.category].one} by ${item.brand}`
                  : CATEGORY_LABEL[item.category].one}
              </p>

              <div className="mb-5 overflow-hidden rounded-[18px] bg-fill [&>*+*]:border-t [&>*+*]:border-separator">
                <Row label="Colors">
                  {item.colors.length ? (
                    <span className="inline-flex justify-end">
                      <ColorDots colors={item.colors} withNames />
                    </span>
                  ) : (
                    'None set'
                  )}
                </Row>
                <Row label="Seasons">{item.seasons.length ? item.seasons.map(cap).join(', ') : 'All year'}</Row>
                <Row label="In outfits">{usedIn ? usedIn : 'Not yet'}</Row>
                <Row label="Worn">
                  {worn.length
                    ? `${worn.length} ${worn.length === 1 ? 'time' : 'times'} · ${lastWornLabel(lastWorn, today).toLowerCase()}`
                    : 'Not logged yet'}
                </Row>
                {item.price != null && (
                  <Row label="Price">
                    {item.price}
                    {worn.length > 1 && ` · ${Math.round((item.price / worn.length) * 100) / 100} per wear`}
                  </Row>
                )}
              </div>

              <button
                onClick={styleIt}
                className="press mb-3 flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-[17px] font-semibold text-on-ink"
              >
                <Icon name="rows" size={20} /> Style It
              </button>
              <div className="flex gap-3">
                <button
                  onClick={() => setEditing(true)}
                  className="press flex flex-1 items-center justify-center gap-1.5 rounded-full bg-fill py-3 text-[16px] font-semibold whitespace-nowrap"
                >
                  <Icon name="pencil" size={19} /> Edit
                </button>
                {item.photo && (
                  <button
                    onClick={() => setTouchUp(true)}
                    className="press flex flex-1 items-center justify-center gap-1.5 rounded-full bg-fill py-3 text-[16px] font-semibold whitespace-nowrap"
                  >
                    <Icon name="eraser" size={19} /> {item.cutout ? 'Touch Up' : 'Cut Out'}
                  </button>
                )}
                <button
                  onClick={remove}
                  className={`press flex flex-1 items-center justify-center gap-1.5 rounded-full py-3 text-[16px] font-semibold whitespace-nowrap transition-colors ${
                    confirmDelete ? 'bg-danger text-white' : 'bg-fill text-danger'
                  }`}
                >
                  <Icon name="trash" size={19} /> {confirmDelete ? 'Tap Again' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
      </Sheet>
      <AnimatePresence>
        {touchUp && item?.photo && (
          <CutoutEditor
            photo={item.photo}
            cutout={item.cutout}
            cutoutBox={item.cutoutBox}
            onCancel={() => setTouchUp(false)}
            onSave={async (r) => {
              await repo.updateItem(item.id, {
                cutout: r.cutout,
                cutoutBox: r.cutoutBox,
              })
              setTouchUp(false)
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}
