import { useEffect, useState } from 'react'
import { useOutfitPieces, useWears } from '../data/hooks'
import { repo } from '../data/repository'
import type { Item, Outfit } from '../data/types'
import { layersForOutfit, renderLayers, SHARE_BACKGROUND } from '../lib/collage'
import { imageFileName, shareFile } from '../lib/share'
import { useToday } from '../lib/useToday'
import { useBuilder } from '../state/builder'
import { useCanvas } from '../state/canvas'
import { useUI } from '../state/ui'
import { TextField } from '../ui/Form'
import { Icon } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'
import { OutfitCollage } from '../ui/OutfitCollage'
import { Sheet, SheetButton } from '../ui/Sheet'

/** Keyed by outfit, so rename and delete-confirm state starts fresh for each one. */
function OutfitBody({
  outfit,
  pieces,
  renaming,
  setRenaming,
  close,
}: {
  outfit: Outfit
  pieces: Item[]
  renaming: string | null
  setRenaming: (v: string | null) => void
  close: () => void
}) {
  const { selectItem, setTab, showToast, setCreateMode } = useUI()
  const load = useBuilder((s) => s.load)
  const loadCanvas = useCanvas((s) => s.load)
  const isCanvas = outfit.mode === 'canvas'
  const [sharing, setSharing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const wears = useWears()
  const today = useToday()

  useEffect(() => {
    if (!confirmDelete) return
    const t = setTimeout(() => setConfirmDelete(false), 3000)
    return () => clearTimeout(t)
  }, [confirmDelete])

  const remove = async () => {
    if (!confirmDelete) return setConfirmDelete(true)
    await repo.deleteOutfit(outfit.id)
    close()
    showToast({ text: 'Outfit deleted' })
  }

  const openInBuilder = () => {
    load(pieces)
    setCreateMode('rows')
    close()
    setTab('create')
  }

  // Canvas outfits are edited in place; a Mix & Match look becomes a new canvas arrangement
  const openInCanvas = async () => {
    // A Mix & Match look opens laid flat; a canvas outfit as it was saved
    loadCanvas(
      await layersForOutfit(pieces, isCanvas ? outfit.layers : []),
      isCanvas ? outfit.id : null,
      isCanvas ? !!outfit.figure : false,
    )
    setCreateMode('canvas')
    close()
    setTab('create')
  }

  const wornToday = !!wears?.some(
    (w) => w.date === today && w.itemIds.length === pieces.length && pieces.every((p) => w.itemIds.includes(p.id)),
  )
  const wearToday = async () => {
    await repo.logWear(
      today,
      pieces.map((p) => p.id),
      outfit.id,
    )
    showToast({ text: 'Logged for today', action: { label: 'Calendar', run: () => (close(), setTab('calendar')) } })
  }

  const shareImage = async () => {
    setSharing(true)
    try {
      const layers = await layersForOutfit(pieces, isCanvas ? outfit.layers : [])
      const blob = await renderLayers(pieces, layers, {
        width: 1080,
        background: SHARE_BACKGROUND,
        figure: isCanvas && outfit.figure,
      })
      if (blob) await shareFile(new File([blob], imageFileName(outfit.name), { type: 'image/png' }), outfit.name)
    } finally {
      setSharing(false)
    }
  }

  if (renaming !== null) return <TextField label="Outfit name" value={renaming} onChange={setRenaming} />

  return (
    <div>
      <div className="tile mx-auto mb-4 w-full max-w-[260px] p-4">
        <OutfitCollage
          items={pieces}
          layers={isCanvas ? outfit.layers : undefined}
          figure={isCanvas && outfit.figure}
        />
      </div>

      <button onClick={() => setRenaming(outfit.name)} className="group mb-0.5 flex items-center gap-2 text-left">
        <h2 className="text-[28px] leading-tight font-bold tracking-tight">{outfit.name}</h2>
        <Icon name="pencil" size={18} className="text-label-3 group-hover:text-label-2" />
      </button>
      <p className="mb-4 text-[15px] text-label-2">
        Saved {new Date(outfit.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
      </p>

      <h3 className="mb-2.5 px-1 text-[15px] font-semibold">Pieces</h3>
      <div className="no-scrollbar -mx-5 mb-5 flex gap-2.5 overflow-x-auto px-5">
        {pieces.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              close()
              selectItem(p.id)
            }}
            className="press w-[92px] shrink-0 text-left"
          >
            <div className="tile flex aspect-square items-center justify-center">
              <ItemImage item={p} className={p.cutout ? 'h-[78%] w-[78%]' : 'h-full w-full rounded-[26px]'} />
            </div>
            <div className="truncate px-1 pt-1.5 text-[13px] font-medium">{p.name}</div>
          </button>
        ))}
      </div>

      <button
        onClick={isCanvas ? openInCanvas : openInBuilder}
        className="press mb-3 flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-[17px] font-semibold text-on-ink"
      >
        <Icon name={isCanvas ? 'canvas' : 'rows'} size={20} /> {isCanvas ? 'Edit in Canvas' : 'Open in Mix & Match'}
      </button>
      <button
        onClick={wearToday}
        disabled={wornToday || !pieces.length}
        className="press mb-3 flex w-full items-center justify-center gap-2 rounded-full bg-fill py-3 text-[17px] font-semibold disabled:opacity-60"
      >
        <Icon name={wornToday ? 'check' : 'calendar'} size={20} /> {wornToday ? 'Worn Today' : 'Wore It Today'}
      </button>
      <div className="mb-3 flex gap-3">
        <button
          onClick={shareImage}
          disabled={sharing}
          className="press flex flex-1 items-center justify-center gap-2 rounded-full bg-fill py-3 text-[17px] font-semibold disabled:opacity-50"
        >
          <Icon name="share" size={20} /> Share Image
        </button>
        <button
          onClick={isCanvas ? openInBuilder : openInCanvas}
          className="press flex flex-1 items-center justify-center gap-2 rounded-full bg-fill py-3 text-[17px] font-semibold"
        >
          <Icon name={isCanvas ? 'rows' : 'canvas'} size={20} /> {isCanvas ? 'Mix & Match' : 'Arrange'}
        </button>
      </div>
      <button
        onClick={remove}
        className={`press flex w-full items-center justify-center gap-2 rounded-full py-3 text-[17px] font-semibold transition-colors ${
          confirmDelete ? 'bg-danger text-white' : 'bg-fill text-danger'
        }`}
      >
        <Icon name="trash" size={20} /> {confirmDelete ? 'Tap Again to Delete' : 'Delete Outfit'}
      </button>
    </div>
  )
}

export function OutfitDetailSheet() {
  const { selectedOutfitId, selectOutfit } = useUI()
  const entry = useOutfitPieces()?.find((x) => x.outfit.id === selectedOutfitId)
  // Rename draft, tagged with the outfit it belongs to so it never leaks to another one
  const [draft, setDraft] = useState<{ id: string; name: string } | null>(null)
  const outfit = entry?.outfit
  const renaming = outfit && draft?.id === outfit.id ? draft.name : null
  const setRenaming = (name: string | null) => setDraft(name === null || !outfit ? null : { id: outfit.id, name })

  const close = () => {
    selectOutfit(null)
    setDraft(null)
  }

  const rename = async () => {
    if (!outfit || renaming === null || !renaming.trim()) return
    await repo.updateOutfit(outfit.id, { name: renaming.trim() })
    setDraft(null)
  }

  return (
    <Sheet
      open={!!outfit}
      onClose={close}
      label={outfit?.name}
      title={renaming !== null ? 'Rename' : undefined}
      leading={renaming !== null ? <SheetButton onClick={() => setDraft(null)}>Cancel</SheetButton> : undefined}
      trailing={
        renaming !== null ? (
          <SheetButton prominent onClick={rename} disabled={!renaming.trim()}>
            Save
          </SheetButton>
        ) : undefined
      }
    >
      {outfit && (
        <OutfitBody
          key={outfit.id}
          outfit={outfit}
          pieces={entry.pieces}
          renaming={renaming}
          setRenaming={setRenaming}
          close={close}
        />
      )}
    </Sheet>
  )
}
