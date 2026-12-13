import { useState } from 'react'
import { useItems, useOutfits, useWears } from '../data/hooks'
import { activeProfileId, storageSuffix, useProfiles } from '../data/profiles'
import { agoLabel, backupDue, SNOOZE_DAYS } from '../lib/backupReminder'
import { useBackup } from '../lib/useBackup'
import { dayKey, parseDay } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { Icon } from './Icon'

export const SNOOZE_KEY = 'wardrobe-backup-snooze'
const snoozeKey = () => SNOOZE_KEY + storageSuffix(activeProfileId())

/** A nudge at the top of the closet when it's time to back up again. */
export function BackupReminder() {
  const { profiles, activeId } = useProfiles()
  const lastBackupAt = profiles.find((p) => p.id === activeId)?.lastBackupAt ?? null
  const items = useItems()
  const outfits = useOutfits()
  const wears = useWears()
  const { backUp, busy } = useBackup()
  // "Later" lasts until a calendar day (YYYY-MM-DD), matching the day-precision clock below
  const [snoozeDay, setSnoozeDay] = useState(() => localStorage.getItem(snoozeKey()))
  // Day precision is plenty, and keeps renders pure: noon today, refreshed when the day changes
  const today = useToday()
  const now = parseDay(today).getTime() + 12 * 3600e3
  const snoozedUntil =
    snoozeDay && /^\d{4}-\d{2}-\d{2}$/.test(snoozeDay) ? parseDay(snoozeDay).getTime() + 12 * 3600e3 : null

  if (!items || !outfits || !wears) return null
  const due = backupDue({
    now,
    lastBackupAt,
    firstItemAt: items.length ? Math.min(...items.map((i) => i.createdAt)) : null,
    lastChangeAt: Math.max(0, ...[...items, ...outfits, ...wears].map((r) => r.updatedAt)),
    snoozedUntil,
  })
  if (!due) return null

  const later = () => {
    const until = parseDay(today)
    until.setDate(until.getDate() + SNOOZE_DAYS)
    localStorage.setItem(snoozeKey(), dayKey(until))
    setSnoozeDay(dayKey(until))
  }

  return (
    <section
      aria-label="Backup reminder"
      className="glass glass-strong flex items-center gap-3 rounded-[var(--radius-card)] px-4 py-3"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#34c759] text-white">
        <Icon name="shield" size={19} strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">Back up your closet</p>
        <p className="text-[13px] leading-snug text-label-2">
          {lastBackupAt ? `Last backup ${agoLabel(lastBackupAt, now)}.` : 'It’s only on this phone so far.'}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-1">
        <button
          onClick={backUp}
          disabled={busy}
          className="press rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-on-ink disabled:opacity-50"
        >
          Back Up
        </button>
        <button onClick={later} className="press rounded-full px-3.5 py-1 text-[13px] font-semibold text-label-2">
          Later
        </button>
      </div>
    </section>
  )
}
