import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES, type Category, type Item } from '../data/types'
import { CATEGORY_LABEL } from '../lib/filter'
import { placeNew } from '../lib/canvas'
import { dressFigure } from '../lib/figure'
import { useAspects } from '../lib/useAspects'
import { useCanvas } from '../state/canvas'
import { CanvasBoard } from '../ui/CanvasBoard'
import { Icon, type IconName } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'

function ToolbarButton({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: IconName
  label: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`press flex h-10 w-11 items-center justify-center rounded-full ${danger ? 'text-danger' : ''}`}
    >
      <Icon name={icon} size={21} />
    </button>
  )
}

/** Free arrangement: the board, a toolbar for the selected piece, and the closet tray to add from. */
export function CanvasPanel({ items, editingName }: { items: Item[]; editingName: string | null }) {
  const { layers, selectedId, add, remove, restack, clear, prune, select, figure, setFigure, replace } = useCanvas()
  const [category, setCategory] = useState<Category | 'all'>('all')
  const onBoard = new Set(layers.map((l) => l.itemId))

  // Pieces deleted from the closet leave the canvas too
  useEffect(() => {
    prune(new Set(items.map((i) => i.id)))
  }, [items, prune])

  const present = useMemo(() => CATEGORIES.filter((c) => items.some((i) => i.category === c)), [items])
  const tray = useMemo(
    () => items.filter((i) => category === 'all' || i.category === category).sort((a, b) => b.createdAt - a.createdAt),
    [items, category],
  )
  const selected = items.find((i) => i.id === selectedId)
  const { aspects } = useAspects(items)

  const addPiece = (item: Item) => {
    if (onBoard.has(item.id)) return add(item.id)
    if (figure) {
      // On the mannequin: put it where it's worn, swapping out what it replaces
      const categoryOf = (id: string) => items.find((i) => i.id === id)?.category
      return replace(dressFigure(layers, categoryOf, item, aspects[item.id]).layers, item.id)
    }
    const pieces = layers.map((l) => items.find((i) => i.id === l.itemId)).filter((i): i is Item => !!i)
    add(item.id, placeNew(layers, pieces, item, aspects), item.category)
  }

  return (
    <div>
      <div className="relative">
        <CanvasBoard
          items={items}
          empty={
            figure ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[100] flex justify-center px-6">
                <p className="glass rounded-[14px] px-3 py-2 text-center text-[13px] leading-snug text-label-2">
                  Tap pieces below to dress the model. Drag to move, pinch with two fingers to resize.
                </p>
              </div>
            ) : (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-12 text-center">
                <Icon name="canvas" size={36} strokeWidth={1.4} className="text-label-3" />
                <p className="text-[17px] font-semibold">Lay out an outfit</p>
                <p className="text-[15px] leading-snug text-label-2">
                  Tap pieces below to add them. Drag to move, pinch with two fingers to resize and turn.
                </p>
              </div>
            )
          }
        />

        <div className="pointer-events-none absolute inset-x-3 top-3 z-[100] flex items-center justify-between gap-2">
          {editingName ? (
            <span className="glass truncate rounded-full px-3 py-1 text-[13px] font-semibold">
              Editing {editingName}
            </span>
          ) : (
            <span />
          )}
          <div className="flex shrink-0 gap-2">
            <button
              onClick={() => setFigure(!figure)}
              aria-pressed={figure}
              className={`press pointer-events-auto flex items-center gap-1 rounded-full px-3 py-1 text-[13px] font-semibold ${
                figure ? 'bg-ink text-on-ink' : 'glass'
              }`}
            >
              <Icon name="person" size={15} strokeWidth={2.2} />
              Model
            </button>
            {layers.length > 0 && (
              <button
                onClick={clear}
                className="glass press pointer-events-auto rounded-full px-3 py-1 text-[13px] font-semibold"
              >
                {editingName ? 'New' : 'Clear'}
              </button>
            )}
          </div>
        </div>

        {selected && (
          <div className="absolute inset-x-0 bottom-3 z-[100] flex justify-center">
            <div
              className="glass glass-strong flex items-center rounded-full px-1"
              role="toolbar"
              aria-label={selected.name}
            >
              <ToolbarButton icon="sendBackward" label="Send backward" onClick={() => restack(selected.id, -1)} />
              <ToolbarButton icon="bringForward" label="Bring forward" onClick={() => restack(selected.id, 1)} />
              <span className="mx-1 h-5 w-px bg-separator" />
              <ToolbarButton
                icon="trash"
                label={`Remove ${selected.name}`}
                danger
                onClick={() => remove(selected.id)}
              />
              <ToolbarButton icon="check" label="Done" onClick={() => select(null)} />
            </div>
          </div>
        )}
      </div>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
        {(['all', ...present] as const).map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`press shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold ${
              category === c ? 'bg-ink text-on-ink' : 'text-label-2'
            }`}
          >
            {c === 'all' ? 'All' : CATEGORY_LABEL[c].many}
          </button>
        ))}
      </div>
      <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Add pieces">
        {tray.map((item) => {
          const on = onBoard.has(item.id)
          return (
            <button
              key={item.id}
              onClick={() => addPiece(item)}
              aria-label={on ? `${item.name}, on the canvas` : `Add ${item.name}`}
              className={`press tile relative flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-[18px] ${
                on ? 'ring-2 ring-ink' : ''
              }`}
            >
              <ItemImage item={item} className={item.cutout ? 'h-[80%] w-[80%]' : 'h-full w-full rounded-[18px]'} />
              {on && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-on-ink">
                  <Icon name="check" size={13} strokeWidth={3} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
