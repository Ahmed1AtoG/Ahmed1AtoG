import { AnimatePresence, motion } from 'framer-motion'
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useItems, useOutfits } from '../data/hooks'
import { repo } from '../data/repository'
import type { CanvasLayer, Category, Item } from '../data/types'
import { renderLayers, renderOutfitPreview, SHARE_BACKGROUND } from '../lib/collage'
import { CATEGORY_LABEL } from '../lib/filter'
import { LAID_WIDTH } from '../lib/flatlay'
import { sameSet, shufflePicks, suggestOutfitName } from '../lib/outfit'
import { imageFileName, shareFile } from '../lib/share'
import { bandFor, dayFeel, dressForWeather, rainLikely, weatherRows } from '../lib/weather'
import { defaultRows, ROW_ORDER, useBuilder } from '../state/builder'
import { useCanvas } from '../state/canvas'
import { useUI } from '../state/ui'
import { useWeather } from '../state/weather'
import { EmptyState, PrimaryButton, SegmentedControl } from '../ui/Controls'
import { Section, TextField, Toggle } from '../ui/Form'
import { Icon, type IconName } from '../ui/Icon'
import { OutfitCollage } from '../ui/OutfitCollage'
import { Screen } from '../ui/Screen'
import { Sheet, SheetButton } from '../ui/Sheet'
import { SwipeRow } from '../ui/SwipeRow'
import { WeatherBar } from '../ui/WeatherBar'
import { CanvasPanel } from './CanvasPanel'

/** Everything the builder shows, derived from the closet and the persisted builder state. */
function useMixMatch(items: Item[]) {
  const { rows, picks, locked, pick, setPicks, setRows, toggleLock } = useBuilder()

  const options = useMemo(() => {
    const out: Partial<Record<Category, Item[]>> = {}
    for (const item of [...items].sort((a, b) => b.createdAt - a.createdAt)) (out[item.category] ??= []).push(item)
    return out
  }, [items])

  const present = ROW_ORDER.filter((c) => options[c]?.length)
  let active = (rows ?? []).filter((c) => present.includes(c))
  if (!active.length) active = defaultRows(items)
  const selection = active.map((c) => options[c]!.find((i) => i.id === picks[c]) ?? options[c]![0])

  // With the weather on, every shuffle sticks to pieces that suit today
  const weather = useWeather((s) => (s.enabled && s.status === 'ready' ? s.weather : null))
  const band = weather ? bandFor(dayFeel(weather)) : null
  const current = Object.fromEntries(active.map((c, i) => [c, selection[i].id]))

  const shuffle = () =>
    setPicks(
      band ? dressForWeather(active, options, current, locked, band) : shufflePicks(active, options, current, locked),
    )

  /** Rows for the weather (a layer when it's cool or wet), then a weather shuffle */
  const dress = () => {
    if (!weather || !band) return
    const rows = weatherRows(active, band, rainLikely(weather), (c) => present.includes(c))
    setRows(rows)
    const cur = Object.fromEntries(rows.map((c) => [c, current[c] ?? options[c]![0].id]))
    setPicks(dressForWeather(rows, options, cur, locked, band))
  }

  return { options, present, active, selection, locked, pick, setRows, toggleLock, shuffle, dress }
}

/**
 * Rows share the height between their own top edge and the tab bar, so the
 * whole outfit is visible at once on any phone.
 */
function useRowSize(rows: number, ref: RefObject<HTMLElement | null>, visible: boolean) {
  const [size, setSize] = useState(140)
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current
      if (!el || !visible) return
      // 112px: hint line and floating tab bar; 34px per row: its label and spacing
      const avail = window.innerHeight - el.getBoundingClientRect().top - 112
      setSize(Math.round(Math.min(220, Math.max(84, avail / Math.max(rows, 1) - 34))))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [rows, ref, visible])
  return size
}

function ToolButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: IconName
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      disabled={disabled}
      className="glass press flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-35"
    >
      <Icon name={icon} size={19} strokeWidth={2} />
    </button>
  )
}

function RowsSheet({
  open,
  onClose,
  present,
  active,
  setRows,
  options,
}: {
  open: boolean
  onClose: () => void
  present: Category[]
  active: Category[]
  setRows: (rows: Category[]) => void
  options: Partial<Record<Category, Item[]>>
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Rows">
      <p className="mb-4 px-1 text-[15px] text-label-2">Choose which pieces make up the outfit.</p>
      <div className="mb-2 overflow-hidden rounded-[18px] bg-fill [&>*+*]:border-t [&>*+*]:border-separator">
        {present.map((c) => {
          const on = active.includes(c)
          return (
            <div key={c} className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[17px]">
                {CATEGORY_LABEL[c].many}
                <span className="ml-2 text-[15px] text-label-2 tabular-nums">{options[c]?.length}</span>
              </span>
              <Toggle
                on={on}
                label={CATEGORY_LABEL[c].many}
                onChange={(v) => {
                  const next = v ? [...active, c] : active.filter((x) => x !== c)
                  if (next.length) setRows(next)
                }}
              />
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}

function SaveSheet({
  open,
  onClose,
  pieces,
  layers,
  figure,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  pieces: Item[]
  /** Canvas arrangement; absent for Mix & Match */
  layers?: CanvasLayer[]
  /** Canvas pieces dressed on the mannequin */
  figure?: boolean
  onSaved?: (id: string) => void
}) {
  const { setTab, selectOutfit, showToast } = useUI()
  const suggestion = suggestOutfitName(pieces)
  const [name, setName] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const value = name ?? suggestion

  const close = () => {
    onClose()
    setTimeout(() => setName(null), 350)
  }

  const save = async () => {
    if (!value.trim() || saving) return
    setSaving(true)
    const preview = await (layers ? renderLayers(pieces, layers, { figure }) : renderOutfitPreview(pieces)).catch(
      () => null,
    )
    const outfit = await repo.addOutfit({
      name: value.trim(),
      itemIds: pieces.map((p) => p.id),
      mode: layers ? 'canvas' : 'rows',
      layers: layers ?? [],
      ...(layers && figure ? { figure: true } : {}),
      preview,
      tags: [],
    })
    setSaving(false)
    onSaved?.(outfit.id)
    close()
    showToast({
      text: 'Saved to Outfits',
      action: {
        label: 'View',
        run: () => {
          setTab('outfits')
          selectOutfit(outfit.id)
        },
      },
    })
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Save Outfit"
      leading={<SheetButton onClick={close}>Cancel</SheetButton>}
      trailing={null}
      footer={
        <button
          onClick={save}
          disabled={!value.trim() || saving}
          className="press w-full rounded-full bg-ink py-3.5 text-[17px] font-semibold text-on-ink disabled:opacity-40"
        >
          Save Outfit
        </button>
      }
    >
      <div className="tile mx-auto mb-5 w-full max-w-[240px] p-3">
        <OutfitCollage items={pieces} layers={layers} figure={figure} />
      </div>
      <Section label="Name">
        <TextField label="Outfit name" value={value} onChange={setName} placeholder="e.g. Friday office" />
      </Section>
    </Sheet>
  )
}

export function CreateScreen({ hidden }: { hidden: boolean }) {
  const [rowsOpen, setRowsOpen] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [canvasSaveOpen, setCanvasSaveOpen] = useState(false)
  const items = useItems()
  const outfits = useOutfits()
  const {
    selectItem,
    setAddSheetOpen,
    createMode: mode,
    setCreateMode: setMode,
    showToast,
    setTab,
    selectOutfit,
  } = useUI()
  const canvas = useCanvas()
  const editing = outfits?.find((o) => o.id === canvas.editingOutfitId) ?? null
  const canvasPieces = canvas.layers.map((l) => items?.find((i) => i.id === l.itemId)).filter((i): i is Item => !!i)
  const mm = useMixMatch(items ?? [])
  const ready = !!items && items.length > 0 && mm.active.length > 0
  const rowsRef = useRef<HTMLDivElement>(null)
  const size = useRowSize(mm.active.length, rowsRef, !hidden && mode === 'rows' && ready)
  const ids = mm.selection.map((i) => i.id)
  const saved = !!outfits?.some((o) => sameSet(o.itemIds, ids))

  const shareCanvas = async () => {
    const blob = await renderLayers(canvasPieces, canvas.layers, {
      width: 1080,
      background: SHARE_BACKGROUND,
      figure: canvas.figure,
    })
    if (blob)
      await shareFile(new File([blob], imageFileName(editing?.name ?? 'outfit'), { type: 'image/png' }), 'Outfit')
  }

  const saveCanvas = async () => {
    if (!canvasPieces.length) return
    if (!editing) return setCanvasSaveOpen(true)
    const preview = await renderLayers(canvasPieces, canvas.layers, { figure: canvas.figure }).catch(() => null)
    await repo.updateOutfit(editing.id, {
      itemIds: canvasPieces.map((p) => p.id),
      layers: canvas.layers,
      mode: 'canvas',
      figure: canvas.figure,
      preview,
    })
    showToast({
      text: 'Outfit updated',
      action: {
        label: 'View',
        run: () => {
          setTab('outfits')
          selectOutfit(editing.id)
        },
      },
    })
  }

  const canvasActions = mode === 'canvas' && !!items?.length && (
    <>
      <ToolButton icon="undo" label="Undo" onClick={canvas.undo} disabled={!canvas.past.length} />
      <ToolButton icon="share" label="Share image" onClick={shareCanvas} disabled={!canvasPieces.length} />
      <button
        onClick={saveCanvas}
        disabled={!canvasPieces.length}
        className="press flex h-9 items-center rounded-full bg-ink px-4 text-[15px] font-semibold text-on-ink disabled:opacity-35"
      >
        {editing ? 'Update' : 'Save'}
      </button>
    </>
  )

  const actions =
    mode === 'canvas'
      ? canvasActions
      : ready && (
          <>
            <ToolButton icon="rows" label="Edit rows" onClick={() => setRowsOpen(true)} />
            <ToolButton icon="shuffle" label="Shuffle" onClick={mm.shuffle} />
            <button
              onClick={() => setSaveOpen(true)}
              disabled={saved}
              className={`press flex h-9 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold ${
                saved ? 'glass text-label-2' : 'bg-ink text-on-ink'
              }`}
            >
              {saved && <Icon name="check" size={16} strokeWidth={2.6} />}
              {saved ? 'Saved' : 'Save'}
            </button>
          </>
        )

  return (
    <>
      <Screen
        title="Create"
        hidden={hidden}
        actions={actions}
        titleView={
          <SegmentedControl
            value={mode}
            onChange={setMode}
            options={[
              { value: 'rows', label: 'Mix & Match' },
              { value: 'canvas', label: 'Canvas' },
            ]}
          />
        }
      >
        <AnimatePresence mode="wait" initial={false}>
          {mode === 'rows' ? (
            <motion.div key="rows" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {items && !ready && (
                <EmptyState
                  icon="rows"
                  title="Nothing to mix yet"
                  message="Add a few tops, bottoms and shoes, then swipe through them here to build outfits."
                  action={
                    <PrimaryButton icon="plus" onClick={() => setAddSheetOpen(true)}>
                      Add Item
                    </PrimaryButton>
                  }
                />
              )}
              {ready && (
                <>
                  <WeatherBar onDress={mm.dress} />
                  <div ref={rowsRef} className="space-y-2">
                    {mm.active.map((c, i) => (
                      <SwipeRow
                        key={c}
                        label={CATEGORY_LABEL[c].many}
                        items={mm.options[c]!}
                        selectedId={mm.selection[i].id}
                        onSelect={(id) => mm.pick(c, id)}
                        onOpen={selectItem}
                        size={size}
                        locked={mm.locked.includes(c)}
                        onToggleLock={() => mm.toggleLock(c)}
                        widthScale={LAID_WIDTH[c]}
                      />
                    ))}
                    <p className="pt-2 text-center text-[13px] text-label-2">
                      Swipe to change a piece. Locked rows stay put on shuffle.
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          ) : (
            <motion.div key="canvas" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {items && items.length === 0 ? (
                <EmptyState
                  icon="canvas"
                  title="Nothing to arrange yet"
                  message="Add some clothes first, then lay them out here like a flat-lay."
                  action={
                    <PrimaryButton icon="plus" onClick={() => setAddSheetOpen(true)}>
                      Add Item
                    </PrimaryButton>
                  }
                />
              ) : (
                items && <CanvasPanel items={items} editingName={editing?.name ?? null} />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Screen>

      <RowsSheet
        open={rowsOpen}
        onClose={() => setRowsOpen(false)}
        present={mm.present}
        active={mm.active}
        setRows={mm.setRows}
        options={mm.options}
      />
      <SaveSheet open={saveOpen} onClose={() => setSaveOpen(false)} pieces={mm.selection} />
      <SaveSheet
        open={canvasSaveOpen}
        onClose={() => setCanvasSaveOpen(false)}
        pieces={canvasPieces}
        layers={canvas.layers}
        figure={canvas.figure}
        onSaved={(id) => canvas.load(canvas.layers, id)}
      />
    </>
  )
}
