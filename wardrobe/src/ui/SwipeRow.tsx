import { type KeyboardEvent, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type { Item } from '../data/types'
import { Icon } from './Icon'
import { ItemImage } from './ItemImage'

interface SwipeRowProps {
  label: string
  items: Item[]
  selectedId: string | undefined
  onSelect: (id: string) => void
  /** Tapping the centered piece */
  onOpen: (id: string) => void
  size: number
  locked: boolean
  onToggleLock: () => void
  /** Real-world width of this kind of piece relative to a shirt, so rows keep true proportions */
  widthScale?: number
}

const GAP = 6

/**
 * One row of the Mix & Match builder: a snapping carousel where the centered
 * piece is the pick. Neighbors shrink and fade with their distance from the
 * center, so the column of centered pieces reads as the outfit.
 */
export function SwipeRow({
  label,
  items,
  selectedId,
  onSelect,
  onOpen,
  size,
  locked,
  onToggleLock,
  widthScale = 1,
}: SwipeRowProps) {
  const ref = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const frame = useRef<number | undefined>(undefined)
  const first = useRef(true)
  const step = size + GAP
  const index = Math.max(
    0,
    items.findIndex((i) => i.id === selectedId),
  )
  const indexRef = useRef(index)
  useLayoutEffect(() => {
    indexRef.current = index
  }, [index])

  const paint = useCallback(() => {
    const el = ref.current
    if (!el) return
    const pos = el.scrollLeft / step
    el.querySelectorAll<HTMLElement>('[data-idx]').forEach((child) => {
      const d = Math.min(Math.abs(Number(child.dataset.idx) - pos), 1.6)
      child.style.transform = `scale(${1 - d * 0.3})`
      child.style.opacity = String(1 - d * 0.5)
    })
  }, [step])

  const scrollTo = useCallback(
    (i: number, smooth: boolean) => ref.current?.scrollTo({ left: i * step, behavior: smooth ? 'smooth' : 'auto' }),
    [step],
  )

  // Follow outside changes (shuffle, "Style It", loading an outfit)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (Math.round(el.scrollLeft / step) !== index) scrollTo(index, !first.current)
    first.current = false
    paint()
  }, [index, step, scrollTo, paint])

  // A hidden tab has no width; re-center once it's laid out
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let width = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      scrollTo(indexRef.current, false)
      paint()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [scrollTo, paint])

  const onScroll = () => {
    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(paint)
    clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const el = ref.current
      if (!el) return
      const i = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollLeft / step)))
      if (items[i] && items[i].id !== selectedId) onSelect(items[i].id)
    }, 120)
  }

  const onKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const i = Math.min(items.length - 1, Math.max(0, index + d))
    onSelect(items[i].id)
  }

  const current = items[index]

  return (
    <section className="relative -mx-4" aria-label={label}>
      <div className="flex h-[26px] items-center gap-1.5 px-4">
        <span className="text-[13px] font-semibold">
          {label} <span className="font-normal text-label-2 tabular-nums">{items.length}</span>
        </span>
        <button
          onClick={onToggleLock}
          aria-pressed={locked}
          aria-label={locked ? `Unlock ${label}` : `Lock ${label}`}
          className={`press flex h-[22px] items-center gap-1 rounded-full px-2 text-[12px] font-semibold transition-colors ${
            locked ? 'bg-ink text-on-ink' : 'text-label-2'
          }`}
        >
          <Icon name={locked ? 'lock' : 'lockOpen'} size={13} strokeWidth={2.2} />
          {locked && 'Locked'}
        </button>
      </div>

      <div
        ref={ref}
        onScroll={onScroll}
        onKeyDown={onKey}
        tabIndex={0}
        role="listbox"
        aria-label={`${label}: ${current?.name ?? 'none'}`}
        aria-activedescendant={current ? `opt-${current.id}` : undefined}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain focus-visible:outline-none"
        style={{ gap: GAP, height: size + 4, touchAction: 'pan-x pan-y' }}
      >
        <div className="shrink-0" style={{ width: `calc(50% - ${size / 2 + GAP}px)` }} />
        {items.map((item, i) => (
          <button
            key={item.id}
            id={`opt-${item.id}`}
            role="option"
            aria-selected={i === index}
            aria-label={item.name}
            data-idx={i}
            onClick={() => (i === index ? onOpen(item.id) : onSelect(item.id))}
            className="flex shrink-0 snap-center items-center justify-center will-change-transform"
            style={{ width: size, height: size, transition: 'opacity 0.15s linear' }}
          >
            <ItemImage
              item={item}
              className={item.cutout ? 'h-[92%]' : 'h-[86%] rounded-[18px]'}
              style={{ width: `${(item.cutout ? 92 : 86) * widthScale}%` }}
            />
          </button>
        ))}
        <div className="shrink-0" style={{ width: `calc(50% - ${size / 2 + GAP}px)` }} />
      </div>
    </section>
  )
}
