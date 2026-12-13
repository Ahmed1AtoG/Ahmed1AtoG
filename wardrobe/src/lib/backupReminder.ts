const DAY = 864e5

/** Back up again this long after the last backup, if anything changed since */
export const REMIND_AFTER = 14 * DAY
/** A closet never backed up: remind once its first piece is this old */
export const FIRST_REMINDER = 3 * DAY
/** "Later" puts the reminder off this many days */
export const SNOOZE_DAYS = 7

export interface BackupState {
  now: number
  /** When this closet was last backed up, if ever */
  lastBackupAt: number | null
  /** The first piece's date, or null for an empty closet */
  firstItemAt: number | null
  /** Latest change to any piece, outfit or calendar day */
  lastChangeAt: number
  /** "Later" was tapped until this time */
  snoozedUntil: number | null
}

/**
 * Whether to suggest a backup: the closet lives only on this device, so a
 * lost phone loses it. Not for an empty closet, not while snoozed, and not
 * when nothing changed since the last backup.
 */
export function backupDue({ now, lastBackupAt, firstItemAt, lastChangeAt, snoozedUntil }: BackupState): boolean {
  if (firstItemAt === null) return false
  if (snoozedUntil !== null && now < snoozedUntil) return false
  if (lastBackupAt === null) return now - firstItemAt >= FIRST_REMINDER
  return lastChangeAt > lastBackupAt && now - lastBackupAt >= REMIND_AFTER
}

/** "3 weeks ago", "10 days ago" */
export function agoLabel(then: number, now: number): string {
  const days = Math.floor((now - then) / DAY)
  if (days >= 60) return `${Math.floor(days / 30)} months ago`
  if (days >= 14) return `${Math.floor(days / 7)} weeks ago`
  return days === 1 ? 'yesterday' : `${days} days ago`
}
