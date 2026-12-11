import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import type { CanvasLayer, Item } from '../data/types'
import { clampLayer, drag, normalizeAngle, pinch, type Point } from '../lib/canvas'
import { useCanvas } from '../state/canvas'
import { Figure } from './Figure'
import { LayerView } from './LayerView'

type Gesture =
  | { kind: 'drag'; layer: CanvasLayer; from: Point }
  | { kind: 'pinch'; layer: CanvasLayer; a: Point; b: Point; ids: [number, number] }

/**
 * The free-arrangement surface. One finger moves the piece under it; a
 * second finger anywhere on the board pinches and turns the selected piece.
 * Trackpads: pinch or ⌘/Ctrl-scroll to resize, Shift-scroll to turn.
 * Keyboard: arrows move, + and − resize, [ and ] turn, Delete removes.
 */
export function CanvasBoard({ items, empty }: { items: Item[]; empty: React.ReactNode }) {
  const { layers, selectedId, select, update, checkpoint, remove, figure } = useCanvas()
  const ref = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  const wheelIdle = useRef<number | undefined>(undefined)
  const [size, setSize] = useState({ w: 1, h: 1 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const local = (e: { clientX: number; clientY: number }): Point => {
    const r = ref.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const current = () => useCanvas.getState().layers.find((l) => l.itemId === useCanvas.getState().selectedId)

  const startFromPointers = () => {
    const layer = current()
    const pts = [...pointers.current.entries()]
    if (!layer || pts.length === 0) return (gesture.current = null)
    if (pts.length >= 2) {
      const [[ia, a], [ib, b]] = pts
      gesture.current = { kind: 'pinch', layer, a, b, ids: [ia, ib] }
    } else gesture.current = { kind: 'drag', layer, from: pts[0][1] }
  }

  const onPointerDown = (e: PointerEvent) => {
    const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-layer]')?.dataset.layer
    // A first finger picks the piece under it (or deselects on empty space)
    if (pointers.current.size === 0) {
      select(hit ?? null)
      if (!hit) return
      checkpoint()
    }
    try {
      ref.current!.setPointerCapture(e.pointerId)
    } catch {
      // Not every pointer can be captured (e.g. synthetic ones); moves still arrive on the board
    }
    pointers.current.set(e.pointerId, local(e))
    startFromPointers()
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, local(e))
    const g = gesture.current
    if (!g) return
    if (g.kind === 'drag') update(drag(g.layer, g.from, local(e), size))
    else {
      const a1 = pointers.current.get(g.ids[0])
      const b1 = pointers.current.get(g.ids[1])
      if (a1 && b1) update(pinch(g.layer, g.a, g.b, a1, b1, size))
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return
    // Lifting one of two fingers continues as a drag from where things are now
    startFromPointers()
  }

  const onWheel = (e: globalThis.WheelEvent) => {
    const layer = current()
    if (!layer || !(e.ctrlKey || e.metaKey || e.shiftKey)) return
    e.preventDefault()
    if (wheelIdle.current === undefined) checkpoint()
    clearTimeout(wheelIdle.current)
    wheelIdle.current = window.setTimeout(() => (wheelIdle.current = undefined), 300)
    if (e.shiftKey) update({ ...layer, rotation: normalizeAngle(layer.rotation + (e.deltaY || e.deltaX) * 0.3) })
    else update(clampLayer({ ...layer, scale: layer.scale * Math.exp(-e.deltaY * 0.01) }))
  }

  // React wheel listeners are passive; this one must be able to stop page zoom
  const wheelRef = useRef(onWheel)
  useEffect(() => {
    wheelRef.current = onWheel
  })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fn = (e: globalThis.WheelEvent) => wheelRef.current(e)
    el.addEventListener('wheel', fn, { passive: false })
    return () => el.removeEventListener('wheel', fn)
  }, [])

  const onKeyDown = (e: KeyboardEvent) => {
    const layer = current()
    if (!layer) return
    const step = e.shiftKey ? 0.05 : 0.01
    const keys: Record<string, Partial<CanvasLayer>> = {
      ArrowLeft: { x: layer.x - step },
      ArrowRight: { x: layer.x + step },
      ArrowUp: { y: layer.y - step },
      ArrowDown: { y: layer.y + step },
      '+': { scale: layer.scale * 1.08 },
      '=': { scale: layer.scale * 1.08 },
      '-': { scale: layer.scale / 1.08 },
      '[': { rotation: normalizeAngle(layer.rotation - 5) },
      ']': { rotation: normalizeAngle(layer.rotation + 5) },
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      return remove(layer.itemId)
    }
    if (e.key === 'Escape') return select(null)
    const patch = keys[e.key]
    if (!patch) return
    e.preventDefault()
    checkpoint()
    update(clampLayer({ ...layer, ...patch }))
  }

  const selectedItem = items.find((i) => i.id === selectedId)

  return (
    <div
      ref={ref}
      role="application"
      aria-label={
        selectedItem
          ? `Outfit canvas. ${selectedItem.name} selected: arrow keys move it, plus and minus resize, brackets turn it.`
          : 'Outfit canvas'
      }
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className="tile relative isolate mx-auto aspect-[4/5] touch-none overflow-hidden select-none focus-visible:outline-offset-4"
      // As wide as the screen allows while the tray and tab bar still fit below it
      style={{
        width: 'min(100%, calc((100dvh - 300px - env(safe-area-inset-top) - env(safe-area-inset-bottom)) * 0.8))',
      }}
    >
      {figure && <Figure />}
      {layers.map((l) => {
        const item = items.find((i) => i.id === l.itemId)
        return item ? <LayerView key={l.itemId} layer={l} item={item} selected={l.itemId === selectedId} /> : null
      })}
      {layers.length === 0 && empty}
    </div>
  )
}
