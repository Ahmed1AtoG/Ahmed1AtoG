import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useItems, useWears } from '../data/hooks'
import type { Item, Wear } from '../data/types'
import { lastWornLabel, monthGrid, type ItemStat, wearStats } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { useUI } from '../state/ui'
import { EmptyState, PrimaryButton } from '../ui/Controls'
import { Icon } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'
import { OutfitCollage } from '../ui/OutfitCollage'
import { Screen } from '../ui/Screen'

const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Date(2026, 1, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }),
) // Feb 1 2026 is a Sunday

const money = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

/** One day of the month: the first piece worn, or just the date. */
function DayCell({
  day,
  today,
  wear,
  pieces,
  onOpen,
}: {
  day: string
  today: string
  wear: Wear | undefined
  pieces: Item[]
  onOpen: () => void
}) {
  const future = day > today
  const n = Number(day.slice(8))
  const label = new Date(`${day}T12:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  const hero = pieces.find((p) => p.category === 'dress') ?? pieces.find((p) => p.category === 'top') ?? pieces[0]
  return (
    <button
      onClick={onOpen}
      disabled={future}
      aria-label={wear ? `${label}, ${pieces.length} ${pieces.length === 1 ? 'piece' : 'pieces'} worn` : label}
      aria-current={day === today ? 'date' : undefined}
      className={`press relative flex aspect-square items-center justify-center rounded-[12px] disabled:opacity-35 ${
        wear ? 'tile' : ''
      } ${day === today ? 'ring-2 ring-ink ring-offset-2 ring-offset-[var(--bg)]' : ''}`}
    >
      {hero ? (
        <>
          <ItemImage item={hero} contain className="relative z-[1] h-[78%] w-[78%]" />
          <span className="absolute top-0.5 left-1.5 z-[2] text-[10px] font-semibold text-label-2">{n}</span>
        </>
      ) : (
        <span className={`text-[15px] ${day === today ? 'font-bold' : 'font-medium'}`}>{n}</span>
      )}
    </button>
  )
}

function StatTile({ stat, caption, onOpen }: { stat: ItemStat; caption: string; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      aria-label={`${stat.item.name}, ${caption}`}
      className="press w-[104px] shrink-0 text-left"
    >
      <div className={`tile flex aspect-square items-center justify-center ${stat.item.cutout ? 'tile-floor' : ''}`}>
        <ItemImage
          item={stat.item}
          className={
            stat.item.cutout ? 'relative z-[1] h-[72%] w-[72%] -translate-y-[3%]' : 'h-full w-full rounded-[inherit]'
          }
        />
      </div>
      <div className="truncate px-1 pt-1.5 text-[13px] leading-4 font-semibold">{stat.item.name}</div>
      <div className="truncate px-1 text-[12px] leading-4 text-label-2">{caption}</div>
    </button>
  )
}

function Section({ title, footer, children }: { title: string; footer?: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2.5 px-1 text-[20px] font-bold tracking-tight">{title}</h2>
      {children}
      {footer && <p className="mt-2 px-1 text-[13px] text-label-2">{footer}</p>}
    </section>
  )
}

function Shelf({ children }: { children: React.ReactNode }) {
  return <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">{children}</div>
}

export function CalendarScreen({ hidden }: { hidden: boolean }) {
  const items = useItems()
  const wears = useWears()
  const { openDay, selectItem, setAddSheetOpen } = useUI()
  const today = useToday()
  const [month, setMonth] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items])
  const byDay = useMemo(() => new Map((wears ?? []).map((w) => [w.date, w])), [wears])
  const stats = useMemo(() => wearStats(items ?? [], wears ?? [], today), [items, wears, today])
  const piecesOf = (w: Wear | undefined) => (w?.itemIds ?? []).map((id) => byId.get(id)).filter((i): i is Item => !!i)

  const weekStart = useMemo(() => {
    // Monday-first where the locale says so (most of the world), Sunday-first otherwise
    const info = (
      new Intl.Locale(navigator.language) as Intl.Locale & {
        weekInfo?: { firstDay: number }
      }
    ).weekInfo
    return info ? info.firstDay % 7 : 0
  }, [])
  const weeks = monthGrid(month.y, month.m, weekStart)
  const monthName = new Date(month.y, month.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const isThisMonth = today.startsWith(`${month.y}-${String(month.m + 1).padStart(2, '0')}`)
  const shift = (d: number) =>
    setMonth(({ y, m }) => {
      const next = new Date(y, m + d, 1)
      return { y: next.getFullYear(), m: next.getMonth() }
    })

  const todayWear = byDay.get(today)
  const todayPieces = piecesOf(todayWear)
  const n = stats.daysThisMonth

  if (items && items.length === 0) {
    return (
      <Screen title="Calendar" hidden={hidden}>
        <EmptyState
          icon="calendar"
          title="Nothing to log yet"
          message="Add the clothes you own, then log what you wear each day to see what you reach for and what you don't."
          action={
            <PrimaryButton icon="camera" onClick={() => setAddSheetOpen(true)}>
              Add First Item
            </PrimaryButton>
          }
        />
      </Screen>
    )
  }

  return (
    <Screen
      title="Calendar"
      subtitle={n ? `${n} ${n === 1 ? 'day' : 'days'} logged this month` : 'Log what you wear each day'}
      hidden={hidden}
    >
      {/* Today */}
      <button
        onClick={() => openDay(today)}
        className="press tile mb-5 flex w-full items-center gap-4 p-3 text-left"
        aria-label={todayWear ? "Today's outfit" : "Log today's outfit"}
      >
        <div className="w-[84px] shrink-0">
          {todayPieces.length ? (
            <OutfitCollage items={todayPieces} />
          ) : (
            <div className="flex aspect-[4/5] items-center justify-center rounded-[14px] bg-fill text-label-2">
              <Icon name="plus" size={26} />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold tracking-wide text-label-2 uppercase">Today</div>
          <div className="text-[20px] leading-tight font-bold tracking-tight">
            {todayWear ? 'Logged' : 'What are you wearing?'}
          </div>
          <div className="mt-0.5 truncate text-[15px] text-label-2">
            {todayWear
              ? todayPieces.map((p) => p.name).join(', ') || 'Pieces since deleted'
              : 'Pick an outfit or the pieces'}
          </div>
        </div>
        <Icon name="chevronRight" size={20} className="shrink-0 text-label-3" />
      </button>

      {/* Month */}
      <div className="glass glass-strong rounded-[var(--radius-card)] p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold">{monthName}</h2>
          <div className="flex gap-1">
            <button
              aria-label="Previous month"
              onClick={() => shift(-1)}
              className="press flex h-9 w-9 items-center justify-center rounded-full text-tint"
            >
              <Icon name="chevronLeft" size={20} />
            </button>
            <button
              aria-label="Next month"
              onClick={() => shift(1)}
              disabled={isThisMonth}
              className="press flex h-9 w-9 items-center justify-center rounded-full text-tint disabled:opacity-30"
            >
              <Icon name="chevronRight" size={20} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[12px] font-semibold text-label-3" aria-hidden>
          {WEEKDAYS.slice(weekStart)
            .concat(WEEKDAYS.slice(0, weekStart))
            .map((d, i) => (
              <div key={i}>{d}</div>
            ))}
        </div>
        <motion.div
          key={`${month.y}-${month.m}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid grid-cols-7 gap-1"
          role="grid"
          aria-label={monthName}
        >
          {weeks
            .flat()
            .map((day, i) =>
              day ? (
                <DayCell
                  key={day}
                  day={day}
                  today={today}
                  wear={byDay.get(day)}
                  pieces={piecesOf(byDay.get(day))}
                  onOpen={() => openDay(day)}
                />
              ) : (
                <div key={`pad-${i}`} />
              ),
            )}
        </motion.div>
      </div>

      {stats.mostWorn.length > 0 && (
        <Section title="Most Worn">
          <Shelf>
            {stats.mostWorn.slice(0, 10).map((s) => (
              <StatTile
                key={s.item.id}
                stat={s}
                caption={`${s.wears} ${s.wears === 1 ? 'time' : 'times'}`}
                onOpen={() => selectItem(s.item.id)}
              />
            ))}
          </Shelf>
        </Section>
      )}

      {wears && wears.length > 0 && stats.notLately.length > 0 && (
        <Section title="Not Worn Lately" footer="Not worn in a month or more. Pieces added this week aren’t counted.">
          <Shelf>
            {stats.notLately.slice(0, 10).map((s) => (
              <StatTile
                key={s.item.id}
                stat={s}
                caption={s.lastWorn ? lastWornLabel(s.lastWorn, today) : 'Never worn'}
                onOpen={() => selectItem(s.item.id)}
              />
            ))}
          </Shelf>
        </Section>
      )}

      {stats.costPerWear.length > 0 && (
        <Section title="Cost per Wear" footer="What each piece cost, divided by the times you’ve worn it.">
          <div className="glass glass-strong overflow-hidden rounded-[var(--radius-card)] [&>*+*]:border-t [&>*+*]:border-separator">
            {stats.costPerWear.slice(0, 8).map((s) => (
              <button
                key={s.item.id}
                onClick={() => selectItem(s.item.id)}
                className="press flex w-full items-center gap-3 px-4 py-2.5 text-left"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-fill">
                  <ItemImage item={s.item} contain className="h-[80%] w-[80%]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px]">{s.item.name}</div>
                  <div className="text-[13px] text-label-2">
                    {money(s.item.price!)} · worn {s.wears} {s.wears === 1 ? 'time' : 'times'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[17px] font-semibold tabular-nums">
                    {money(Math.round(s.costPerWear! * 100) / 100)}
                  </div>
                  <div className="text-[12px] text-label-2">per wear</div>
                </div>
              </button>
            ))}
          </div>
        </Section>
      )}

      {wears && wears.length === 0 && (
        <p className="mt-6 px-6 text-center text-[15px] text-label-2">
          Log a few days and you’ll see your most worn pieces, the ones you’ve forgotten, and what each costs per wear.
        </p>
      )}
    </Screen>
  )
}
