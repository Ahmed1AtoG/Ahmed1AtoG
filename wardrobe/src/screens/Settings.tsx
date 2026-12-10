import { useRef, useState } from 'react'
import { useItems, useOutfits } from '../data/hooks'
import { repo } from '../data/repository'
import { BackupError, backupFileName, decodeBackup, encodeBackup } from '../lib/backup'
import { useStorageStatus } from '../lib/storage'
import { useUI } from '../state/ui'
import { ListGroup, ListRow, SegmentedControl } from '../ui/Controls'
import { Screen } from '../ui/Screen'

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** Hands the file to the share sheet (Save to Files, AirDrop, Mail) where there is one, else downloads it. */
async function saveFile(text: string, name: string): Promise<'saved' | 'cancelled'> {
  const file = new File([text], name, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Wardrobe backup' })
      return 'saved'
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled'
      // Share sheet unavailable for this file: fall back to a download
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'saved'
}

export function SettingsScreen({ hidden }: { hidden: boolean }) {
  const { theme, setTheme, showToast, lastBackupAt, setLastBackupAt } = useUI()
  const items = useItems()
  const outfits = useOutfits()
  const storage = useStorageStatus()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const backUp = async () => {
    if (busy) return
    setBusy(true)
    try {
      const text = await encodeBackup(await repo.snapshot())
      if ((await saveFile(text, backupFileName())) === 'saved') {
        setLastBackupAt(Date.now())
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
          r.items || r.outfits
            ? `Restored ${plural(r.items, 'piece')} and ${plural(r.outfits, 'outfit')}`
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
        <ListRow icon="share" iconBg="#34c759" label="Back Up Now" detail={busy ? 'Working…' : `Last: ${last}`} onClick={backUp} />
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

      <p className="text-center text-[13px] text-label-2">Wardrobe 0.3.0</p>
    </Screen>
  )
}
