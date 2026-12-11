import { useMemo, useState } from 'react'
import { useItems, useOutfitPieces, useWears } from '../data/hooks'
import { repo } from '../data/repository'
import type { Category, Item } from '../data/types'
import { CATEGORY_LABEL } from '../lib/filter'
import { useToday } from '../lib/useToday'
import { useUI } from '../state/ui'
import { SegmentedControl } from '../ui/Controls'
import { Icon } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'
import { OutfitCollage } from '../ui/OutfitCollage'
import { Sheet, SheetButton } from '../ui/Sheet'

const ORDER: Category[] = ['outerwear', 'top', 'dress', 'bottom', 'shoes', 'bag', 'accessory']

/** Log, change or clear what was worn on one day. */
export function DaySheet() {
  const { calendarDay: day, openDay, showToast } = useUI()
  const wears = useWears()
  const items = useItems()
  const outfits = useOutfitPieces()
  const today = useToday()
  const wear = wears?.find((w) => w.date === day)
  const [picking, setPicking] = useState(false)
  const [source, setSource] = useState<'outfits' | 'pieces'>('outfits')
  const [chosen, setChosen] = useState<Set<string>>(new Set())

  // Fresh state for each day opened
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  if (day !== openedFor) {
    setOpenedFor(day)
    setPicking(false)
    setChosen(new Set(wear?.itemIds ?? []))
    setSource(outfits?.length ? 'outfits' : 'pieces')
  }

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items])
  const pieces = (wear?.itemIds ?? []).map((id) => byId.get(id)).filter((i): i is Item => !!i)
  const grouped = useMemo(
    () =>
      ORDER.map((c) => ({
        c,
        list: (items ?? []).filter((i) => i.category === c),
      })).filter((g) => g.list.length),
    [items],
  )

  const close = () => openDay(null)
  const title = day
    ? day === today
      ? 'Today'
      : new Date(`${day}T12:00`).toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })
    : ''

  const log = async (itemIds: string[], outfitId: string | null = null) => {
    if (!day || !itemIds.length) return
    await repo.logWear(day, itemIds, outfitId)
    showToast({
      text: day === today ? 'Logged for today' : `Logged for ${title}`,
    })
    close()
  }

  const clear = async () => {
    if (!wear) return
    await repo.deleteWear(wear.id)
    close()
  }

  const showPicker = picking || !wear

  const toggle = (id: string) =>
    setChosen((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <Sheet
      open={!!day}
      onClose={close}
      title={title}
      leading={wear && picking ? <SheetButton onClick={() => setPicking(false)}>Back</SheetButton> : undefined}
      trailing={
        showPicker && source === 'pieces' ? (
          <SheetButton prominent disabled={!chosen.size} onClick={() => log([...chosen])}>
            Log {chosen.size || ''}
          </SheetButton>
        ) : undefined
      }
    >
      {!showPicker ? (
        <div>
          <div className="tile mx-auto mb-4 w-full max-w-[260px] p-3">
            <OutfitCollage items={pieces} />
          </div>
          <p className="mb-5 text-center text-[15px] text-label-2">
            {pieces.length ? pieces.map((p) => p.name).join(', ') : 'These pieces were deleted from your closet.'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => {
                setChosen(new Set(wear?.itemIds ?? []))
                setSource('pieces')
                setPicking(true)
              }}
              className="press flex flex-1 items-center justify-center gap-2 rounded-full bg-fill py-3 text-[17px] font-semibold"
            >
              <Icon name="pencil" size={20} /> Change
            </button>
            <button
              onClick={clear}
              className="press flex flex-1 items-center justify-center gap-2 rounded-full bg-fill py-3 text-[17px] font-semibold text-danger"
            >
              <Icon name="trash" size={20} /> Remove
            </button>
          </div>
        </div>
      ) : (
        <div>
          {!!outfits?.length && (
            <div className="mb-4">
              <SegmentedControl
                value={source}
                onChange={setSource}
                options={[
                  { value: 'outfits', label: 'Saved Outfits' },
                  { value: 'pieces', label: 'Pick Pieces' },
                ]}
              />
            </div>
          )}

          {source === 'outfits' && outfits?.length ? (
            <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
              {outfits.map(({ outfit, pieces: ps }) => (
                <button
                  key={outfit.id}
                  onClick={() =>
                    log(
                      ps.map((p) => p.id),
                      outfit.id,
                    )
                  }
                  disabled={!ps.length}
                  aria-label={`Log ${outfit.name}`}
                  className="press text-left disabled:opacity-40"
                >
                  <div className="tile p-1.5">
                    <OutfitCollage
                      items={ps}
                      layers={outfit.mode === 'canvas' ? outfit.layers : undefined}
                      figure={outfit.figure}
                    />
                  </div>
                  <div className="truncate px-1 pt-1.5 text-[13px] font-semibold">{outfit.name}</div>
                </button>
              ))}
            </div>
          ) : (
            grouped.map(({ c, list }) => (
              <section key={c} className="mb-4">
                <h3 className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-label-2 uppercase">
                  {CATEGORY_LABEL[c].many}
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {list.map((item) => {
                    const on = chosen.has(item.id)
                    return (
                      <button
                        key={item.id}
                        onClick={() => toggle(item.id)}
                        aria-pressed={on}
                        aria-label={item.name}
                        className={`press relative flex aspect-square items-center justify-center rounded-[14px] bg-fill ${
                          on ? 'ring-2 ring-ink' : ''
                        }`}
                      >
                        <ItemImage item={item} contain className="h-[78%] w-[78%]" />
                        {on && (
                          <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-on-ink">
                            <Icon name="check" size={13} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      )}
    </Sheet>
  )
}
