import { describe, expect, it } from 'vitest'
import { agoLabel, backupDue, type BackupState } from './backupReminder'

const DAY = 864e5
const now = 100 * DAY
const base: BackupState = {
  now,
  lastBackupAt: null,
  firstItemAt: now - 30 * DAY,
  lastChangeAt: now - DAY,
  snoozedUntil: null,
}

describe('backupDue', () => {
  it('never for an empty closet', () => {
    expect(backupDue({ ...base, firstItemAt: null })).toBe(false)
  })

  it('reminds a closet never backed up once its first piece is a few days old', () => {
    expect(backupDue(base)).toBe(true)
    expect(backupDue({ ...base, firstItemAt: now - DAY })).toBe(false)
  })

  it('reminds two weeks after the last backup, only if something changed', () => {
    expect(backupDue({ ...base, lastBackupAt: now - 15 * DAY, lastChangeAt: now - 2 * DAY })).toBe(true)
    expect(backupDue({ ...base, lastBackupAt: now - 15 * DAY, lastChangeAt: now - 16 * DAY })).toBe(false)
    expect(backupDue({ ...base, lastBackupAt: now - 5 * DAY, lastChangeAt: now - DAY })).toBe(false)
  })

  it('stays quiet while snoozed', () => {
    expect(backupDue({ ...base, snoozedUntil: now + DAY })).toBe(false)
    expect(backupDue({ ...base, snoozedUntil: now - DAY })).toBe(true)
  })
})

describe('agoLabel', () => {
  it('reads naturally', () => {
    expect(agoLabel(now - DAY, now)).toBe('yesterday')
    expect(agoLabel(now - 10 * DAY, now)).toBe('10 days ago')
    expect(agoLabel(now - 22 * DAY, now)).toBe('3 weeks ago')
    expect(agoLabel(now - 75 * DAY, now)).toBe('2 months ago')
  })
})
