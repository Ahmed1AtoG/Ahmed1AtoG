import { useRef, useState } from 'react'
import {
  activeProfileId,
  addProfile,
  dbNameFor,
  DEFAULT_ID,
  deleteProfile,
  type Profile,
  renameProfile,
  switchProfile,
  useProfiles,
} from '../data/profiles'
import { Repository, WardrobeDB } from '../data/repository'
import { BackupError, decodeBackup } from '../lib/backup'
import { useUI } from '../state/ui'
import { ListGroup, ListRow } from '../ui/Controls'
import { TextField } from '../ui/Form'
import { Icon } from '../ui/Icon'
import { Sheet, SheetButton } from '../ui/Sheet'

const AVATAR_COLORS = ['#ff9500', '#34c759', '#007aff', '#af52de', '#ff2d55', '#5ac8fa', '#ffcc00', '#a2845e']

function hue(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

export function Avatar({ profile, size = 29 }: { profile: Profile; size?: number }) {
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: hue(profile.id), fontSize: size * 0.48 }}
    >
      {[...profile.name.trim()][0]?.toUpperCase() ?? '?'}
    </span>
  )
}

/** Settings group: the closets on this device, switching between them, adding, renaming and deleting. */
/** Opens a closet on its Closet tab, so it's clear which one you're in */
function openCloset(id: string) {
  useUI.getState().setTab('closet')
  switchProfile(id)
}

export function ProfileSettings() {
  const { profiles, activeId } = useProfiles()
  const showToast = useUI((s) => s.showToast)
  const [sheet, setSheet] = useState<null | 'new' | 'manage'>(null)
  const [name, setName] = useState('')
  const [names, setNames] = useState<Record<string, string>>({})
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const create = () => {
    const p = addProfile(name)
    setSheet(null)
    openCloset(p.id)
  }

  const openManage = () => {
    setNames(Object.fromEntries(profiles.map((p) => [p.id, p.name])))
    setConfirmDelete(null)
    setSheet('manage')
  }

  const saveNames = () => {
    for (const p of profiles) if (names[p.id] && names[p.id] !== p.name) renameProfile(p.id, names[p.id])
    setSheet(null)
  }

  const remove = async (p: Profile) => {
    if (confirmDelete !== p.id) return setConfirmDelete(p.id)
    await deleteProfile(p.id)
    setConfirmDelete(null)
    showToast({ text: `${p.name} deleted` })
  }

  /** A backup becomes a closet of its own, so several people's backups can live on one device */
  const openBackup = async (file: File | undefined) => {
    if (!file) return
    try {
      const data = decodeBackup(await file.text())
      const p = addProfile(data.profile && data.profile !== 'My Closet' ? data.profile : 'Restored Closet')
      const db = new WardrobeDB(dbNameFor(p.id))
      await new Repository(db).merge(data)
      db.close()
      openCloset(p.id)
    } catch (err) {
      showToast({ text: err instanceof BackupError ? err.message : "That file couldn't be read.", error: true })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <>
      <ListGroup
        header="Closets"
        footer={
          profiles.length > 1
            ? 'Each closet has its own pieces, outfits, calendar and backups. Tap one to open it.'
            : 'Add a closet for someone else who shares this device, or open a backup as a closet of its own.'
        }
      >
        {profiles.map((p) => {
          const open = p.id === activeId
          return (
            <ListRow
              key={p.id}
              avatar={<Avatar profile={p} />}
              label={p.name}
              detail={open ? 'Open' : undefined}
              onClick={open ? undefined : () => openCloset(p.id)}
              trailing={open ? <Icon name="check" size={18} strokeWidth={2.6} className="text-tint" /> : undefined}
            />
          )
        })}
        <ListRow
          icon="plus"
          iconBg="#34c759"
          label="New Closet"
          onClick={() => {
            setName('')
            setSheet('new')
          }}
        />
        <ListRow
          icon="restore"
          iconBg="#007aff"
          label="Open Backup as New Closet"
          onClick={() => fileRef.current?.click()}
        />
        <ListRow icon="pencil" iconBg="#8e8e93" label="Edit Closets" onClick={openManage} />
      </ListGroup>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        data-testid="open-backup-input"
        onChange={(e) => openBackup(e.target.files?.[0])}
      />

      <Sheet
        open={sheet === 'new'}
        onClose={() => setSheet(null)}
        title="New Closet"
        leading={<SheetButton onClick={() => setSheet(null)}>Cancel</SheetButton>}
        trailing={
          <SheetButton prominent onClick={create} disabled={!name.trim()}>
            Create
          </SheetButton>
        }
      >
        <TextField label="Closet name" value={name} placeholder="e.g. Sara" onChange={setName} />
        <p className="mt-3 px-1 text-[13px] text-label-2">
          The new closet starts empty and opens right away. You can switch back in Settings.
        </p>
      </Sheet>

      <Sheet
        open={sheet === 'manage'}
        onClose={() => setSheet(null)}
        title="Edit Closets"
        leading={<SheetButton onClick={() => setSheet(null)}>Cancel</SheetButton>}
        trailing={
          <SheetButton prominent onClick={saveNames}>
            Done
          </SheetButton>
        }
      >
        <div className="space-y-3">
          {profiles.map((p) => {
            const canDelete = p.id !== DEFAULT_ID && p.id !== activeProfileId()
            return (
              <div key={p.id} className="flex items-center gap-2.5">
                <Avatar profile={{ ...p, name: names[p.id] || p.name }} size={34} />
                <div className="min-w-0 flex-1">
                  <TextField
                    label={`Name of ${p.name}`}
                    value={names[p.id] ?? p.name}
                    onChange={(v) => setNames((n) => ({ ...n, [p.id]: v }))}
                  />
                </div>
                {canDelete && (
                  <button
                    onClick={() => remove(p)}
                    aria-label={confirmDelete === p.id ? `Tap again to delete ${p.name}` : `Delete ${p.name}`}
                    className={`press flex h-11 shrink-0 items-center justify-center gap-1 rounded-full px-3 text-[15px] font-semibold ${
                      confirmDelete === p.id ? 'bg-danger text-white' : 'bg-fill text-danger'
                    }`}
                  >
                    <Icon name="trash" size={18} />
                    {confirmDelete === p.id && 'Delete'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
        <p className="mt-4 px-1 text-[13px] text-label-2">
          Deleting a closet removes its pieces, outfits and calendar from this device. Back it up first if you might
          want it again. The open closet and the first one can’t be deleted.
        </p>
      </Sheet>
    </>
  )
}
