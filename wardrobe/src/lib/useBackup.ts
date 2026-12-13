import { useState } from 'react'
import { activeProfile, activeProfileId, markBackedUp } from '../data/profiles'
import { repo } from '../data/repository'
import { useUI } from '../state/ui'
import { backupFileName, encodeBackup } from './backup'
import { shareFile } from './share'

/** Writes this closet's backup file and hands it to the share sheet (Save to Files, iCloud Drive…). */
export function useBackup() {
  const showToast = useUI((s) => s.showToast)
  const [busy, setBusy] = useState(false)

  const backUp = async () => {
    if (busy) return
    setBusy(true)
    try {
      const name = activeProfile().name
      const text = await encodeBackup(await repo.snapshot(), Date.now(), name)
      const file = new File([text], backupFileName(new Date(), name), { type: 'application/json' })
      if ((await shareFile(file, 'Wardrobe backup')) === 'shared') {
        markBackedUp(activeProfileId())
        showToast({ text: 'Backup file created' })
      }
    } catch (err) {
      console.error(err)
      showToast({ text: "The backup couldn't be created. Try again.", error: true })
    } finally {
      setBusy(false)
    }
  }

  return { backUp, busy }
}
