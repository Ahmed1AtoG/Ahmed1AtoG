import type { Item, Wear } from '../data/types'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD (what wears are keyed by) */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Midnight local time of a YYYY-MM-DD key */
export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Whole days from a to b (b later = positive), ignoring daylight-saving shifts */
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 864e5)

export interface ItemStat {
  item: Item
  wears: number
  lastWorn: string | null
  /** price ÷ wears (÷ 1 if never worn), when a price is set */
  costPerWear: number | null
}

export interface WearStats {
  byItem: Map<string, ItemStat>
  mostWorn: ItemStat[]
  /** Not worn in `staleDays` or never, oldest first; pieces added this week are left alone */
  notLately: ItemStat[]
  /** Priced pieces, best value first */
  costPerWear: ItemStat[]
  daysThisMonth: number
}

export function wearStats(items: Item[], wears: Wear[], today: string, staleDays = 30): WearStats {
  const byItem = new Map<string, ItemStat>(
    items.map((item) => [item.id, { item, wears: 0, lastWorn: null, costPerWear: null }]),
  )
  for (const w of wears) {
    if (w.date > today) continue
    for (const id of new Set(w.itemIds)) {
      const s = byItem.get(id)
      if (!s) continue
      s.wears++
      if (!s.lastWorn || w.date > s.lastWorn) s.lastWorn = w.date
    }
  }
  for (const s of byItem.values()) {
    if (s.item.price != null && s.item.price > 0) s.costPerWear = s.item.price / Math.max(1, s.wears)
  }
  const all = [...byItem.values()]
  const addedThisWeek = (s: ItemStat) => daysBetween(dayKey(new Date(s.item.createdAt)), today) < 7
  const month = today.slice(0, 7)
  return {
    byItem,
    mostWorn: all.filter((s) => s.wears > 0).sort((a, b) => b.wears - a.wears || (b.lastWorn! > a.lastWorn! ? 1 : -1)),
    notLately: all
      .filter((s) => !addedThisWeek(s) && (!s.lastWorn || daysBetween(s.lastWorn, today) >= staleDays))
      .sort((a, b) => (a.lastWorn ?? '').localeCompare(b.lastWorn ?? '')),
    costPerWear: all.filter((s) => s.costPerWear !== null).sort((a, b) => a.costPerWear! - b.costPerWear!),
    daysThisMonth: new Set(wears.filter((w) => w.date.startsWith(month) && w.date <= today).map((w) => w.date)).size,
  }
}

/** "Today", "Yesterday", "5 days ago", "3 weeks ago", "Dec 2" */
export function lastWornLabel(lastWorn: string | null, today: string): string {
  if (!lastWorn) return 'Never'
  const d = daysBetween(lastWorn, today)
  if (d <= 0) return 'Today'
  if (d === 1) return 'Yesterday'
  if (d < 14) return `${d} days ago`
  if (d < 60) return `${Math.round(d / 7)} weeks ago`
  return parseDay(lastWorn).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** The weeks of a month as rows of 7 day keys (null outside the month), weeks starting on `weekStart` (0 = Sunday) */
export function monthGrid(year: number, month: number, weekStart = 0): (string | null)[][] {
  const first = new Date(year, month, 1)
  const days = new Date(year, month + 1, 0).getDate()
  const lead = (first.getDay() - weekStart + 7) % 7
  const cells: (string | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= days; d++) cells.push(dayKey(new Date(year, month, d)))
  while (cells.length % 7) cells.push(null)
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}
