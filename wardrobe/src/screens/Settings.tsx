import { useRef, useState } from 'react'
import { useItems, useOutfits } from '../data/hooks'
import { repo } from '../data/repository'
import { BackupError, backupFileName, decodeBackup, encodeBackup } from '../lib/backup'
import { shareFile } from '../lib/share'
import { useStorageStatus } from '../lib/storage'
import { useUI } from '../state/ui'
import { ListGroup, ListRow, SegmentedControl } from '../ui/Controls'
import { Screen } from '../ui/Screen'
import { ModelSettings } from './ModelSettings'
import { ProfileSettings } from './ProfileSettings'
import { activeProfile, markBackedUp, useProfiles } from '../data/profiles'

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** "a", "a and b", "a, b and c" from the non-empty parts */
function listOf(parts: (string | 0)[]) {
  const p = parts.filter((x): x is string => !!x)
  return p.length > 1 ? `${p.slice(0, -1).join(', ')} and ${p[p.length - 1]}` : p[0]
}

export function SettingsScreen({ hidden }: { hidden: boolean }) {
  const { theme, setTheme, showToast } = useUI()
  const { profiles, activeId } = useProfiles()
  const profile = profiles.find((p) => p.id === activeId)!
  const lastBackupAt = profile.lastBackupAt
  const items = useItems()
  const outfits = useOutfits()
  const storage = useStorageStatus()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const backUp = async () => {
    if (busy) return
    setBusy(true)
    try {
      const name = activeProfile().name
      const text = await encodeBackup(await repo.snapshot(), Date.now(), name)
      const file = new File([text], backupFileName(new Date(), name), { type: 'application/json' })
      if ((await shareFile(file, 'Wardrobe backup')) === 'shared') {
        markBackedUp(activeId)
        showToast({ text: 'Backup file created' })
      }
    } catch (err) {
      console.error(err)
      showToast({ text: "The backup couldn't be created. Try again.", error: true })
    } finally {
      setBusy(false)
    }
  }

  const restore = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const r = await repo.merge(decodeBackup(await file.text()))
      showToast({
        text:
          r.items || r.outfits || r.wears
            ? `Restored ${listOf([
                r.items && plural(r.items, 'piece'),
                r.outfits && plural(r.outfits, 'outfit'),
                r.wears && plural(r.wears, 'calendar day'),
              ])}`
            : 'Already up to date',
      })
    } catch (err) {
      showToast({
        text: err instanceof BackupError ? err.message : "That file couldn't be read.",
        error: true,
      })
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const last = lastBackupAt
    ? new Date(lastBackupAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : 'Never'

  return (
    <Screen title="Settings" hidden={hidden}>
      <ProfileSettings />

      <ListGroup header="Appearance">
        <div className="px-4 py-3">
          <SegmentedControl
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'system', label: 'Auto', icon: 'circleHalf' },
              { value: 'light', label: 'Light', icon: 'sun' },
              { value: 'dark', label: 'Dark', icon: 'moon' },
            ]}
          />
        </div>
      </ListGroup>

      <ListGroup header="Library">
        <ListRow icon="hanger" iconBg="#ff9500" label="Pieces" detail={String(items?.length ?? 0)} />
        <ListRow icon="outfits" iconBg="#af52de" label="Outfits" detail={String(outfits?.length ?? 0)} />
      </ListGroup>

      <ListGroup
        header="Backup"
        footer="Your closet is stored only on this device. Save the backup file to Files or iCloud Drive. Restoring adds what's missing and keeps newer changes."
      >
        <ListRow
          icon="share"
          iconBg="#34c759"
          label="Back Up Now"
          detail={busy ? 'Working…' : `Last: ${last}`}
          onClick={backUp}
        />
        <ListRow icon="restore" iconBg="#007aff" label="Restore from Backup" onClick={() => fileRef.current?.click()} />
      </ListGroup>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        data-testid="restore-input"
        onChange={(e) => restore(e.target.files?.[0])}
      />

      <ModelSettings />

      <ListGroup
        header="Storage"
        footer={
          storage === 'unprotected'
            ? 'Safari can clear website data you haven’t opened for a few weeks. Add Wardrobe to your Home Screen (Share, then Add to Home Screen) to keep it, and back up now and then.'
            : 'Your closet is kept on this device until you delete the app.'
        }
      >
        <ListRow
          icon="shield"
          iconBg={storage === 'unprotected' ? '#ff9500' : '#8e8e93'}
          label="Data on This Device"
          detail={storage === 'protected' ? 'Kept' : storage === 'unprotected' ? 'Can be cleared' : '…'}
        />
      </ListGroup>

      <p className="text-center text-[13px] text-label-2">Wardrobe 0.6.1</p>
    </Screen>
  )
}
