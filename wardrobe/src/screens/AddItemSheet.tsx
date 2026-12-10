import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { repo } from '../data/repository'
import { remover } from '../lib/bg/remover'
import { processPhoto, type ProcessedPhoto } from '../lib/process'
import { useBlobUrl } from '../lib/useBlobUrl'
import { useUI } from '../state/ui'
import { Toggle } from '../ui/Form'
import { Icon, type IconName } from '../ui/Icon'
import { ItemImage } from '../ui/ItemImage'
import { Sheet, SheetButton } from '../ui/Sheet'
import { draftIsValid, ItemFields, useItemDraft } from './ItemFields'

type Step = { kind: 'pick' } | { kind: 'processing'; file: File } | { kind: 'details'; result: ProcessedPhoto }

const EMPTY_DRAFT = { name: '', nameTouched: false, category: null, colors: [], seasons: [], brand: '' }

/** Viewfinder corners around a garment: how to frame the shot. */
function Viewfinder() {
  return (
    <div className="tile tile-floor relative mx-auto mb-5 flex h-[150px] w-[150px] items-center justify-center">
      <svg viewBox="0 0 150 150" className="absolute inset-0 text-label-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
        <path d="M22 44V30a8 8 0 0 1 8-8h14M106 22h14a8 8 0 0 1 8 8v14M128 106v14a8 8 0 0 1-8 8h-14M44 128H30a8 8 0 0 1-8-8v-14" />
      </svg>
      <Icon name="hanger" size={64} strokeWidth={1.3} className="relative z-[1] -translate-y-1" />
    </div>
  )
}

function ActionButton({ icon, label, onClick, primary }: { icon: IconName; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`press flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[17px] font-semibold ${
        primary ? 'bg-ink text-on-ink' : 'bg-fill'
      }`}
    >
      <Icon name={icon} size={21} /> {label}
    </button>
  )
}

/** Photo with a light sweep while the model works. */
function Processing({ file }: { file: File }) {
  const url = useBlobUrl(file)
  return (
    <div className="pb-4">
      <div className="relative mx-auto aspect-square w-full max-w-[340px] overflow-hidden rounded-[var(--radius-card)] bg-fill">
        {url && <img src={url} alt="" className="h-full w-full object-cover opacity-80" />}
        <motion.div
          className="absolute inset-y-0 w-1/2"
          style={{
            background: 'linear-gradient(90deg, transparent, rgb(255 255 255 / 0.55), transparent)',
            mixBlendMode: 'overlay',
          }}
          initial={{ x: '-100%' }}
          animate={{ x: '220%' }}
          transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
      <div className="mt-4 flex items-center justify-center gap-2 text-[15px] text-label-2">
        <motion.span animate={{ rotate: [0, 15, -15, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>
          <Icon name="wand" size={18} />
        </motion.span>
        Lifting the piece off the background…
      </div>
    </div>
  )
}

export function AddItemSheet() {
  const { addSheetOpen, setAddSheetOpen, setTab, setFilter } = useUI()
  const [step, setStep] = useState<Step>({ kind: 'pick' })
  const [useCutout, setUseCutout] = useState(true)
  const [saving, setSaving] = useState(false)
  const { draft, update, setDraft } = useItemDraft(EMPTY_DRAFT)
  const cameraRef = useRef<HTMLInputElement>(null)
  const libraryRef = useRef<HTMLInputElement>(null)

  // Start fetching the model as soon as the sheet opens, so it's ready by the time a photo is picked
  useEffect(() => {
    if (addSheetOpen) remover.warmup().catch(() => {})
  }, [addSheetOpen])

  const close = () => {
    setAddSheetOpen(false)
    // Reset after the exit animation
    setTimeout(() => {
      setStep({ kind: 'pick' })
      setDraft(EMPTY_DRAFT)
      setUseCutout(true)
    }, 350)
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setStep({ kind: 'processing', file })
    try {
      const result = await processPhoto(file)
      setUseCutout(result.cutout !== null)
      update({ colors: result.colors })
      setStep({ kind: 'details', result })
    } catch (err) {
      console.error(err)
      alert("That photo couldn't be opened. Try a JPEG or PNG.")
      setStep({ kind: 'pick' })
    }
  }

  const save = async () => {
    if (step.kind !== 'details' || !draftIsValid(draft)) return
    setSaving(true)
    await repo.addItem({
      photo: step.result.photo,
      cutout: useCutout ? step.result.cutout : null,
      name: draft.name.trim(),
      category: draft.category!,
      subcategory: null,
      colors: draft.colors,
      seasons: draft.seasons,
      brand: draft.brand.trim() || null,
      tags: [],
      favorite: false,
    })
    setSaving(false)
    setTab('closet')
    setFilter({ category: 'all', query: '' })
    close()
  }

  const details = step.kind === 'details' ? step.result : null

  return (
    <Sheet
      open={addSheetOpen}
      onClose={close}
      title={details ? 'New Item' : step.kind === 'processing' ? 'Removing Background' : 'Add Item'}
      leading={details ? <SheetButton onClick={close}>Cancel</SheetButton> : undefined}
      trailing={
        details ? (
          <SheetButton prominent onClick={save} disabled={!draftIsValid(draft) || saving}>
            Add
          </SheetButton>
        ) : undefined
      }
    >
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        hidden
        data-testid="library-input"
        onChange={(e) => onFile(e.target.files?.[0])}
      />

      <AnimatePresence mode="wait" initial={false}>
        {step.kind === 'pick' && (
          <motion.div key="pick" exit={{ opacity: 0 }}>
            <div className="pt-1 pb-2 text-center">
              <Viewfinder />
              <h3 className="mb-1 text-[20px] font-bold tracking-tight">One piece per photo</h3>
              <p className="mx-auto mb-6 max-w-[290px] text-[15px] leading-snug text-label-2">
                Lay it flat on a plain surface in good light. The background is removed right on your device.
              </p>
              <div className="space-y-2.5">
                <ActionButton primary icon="camera" label="Take Photo" onClick={() => cameraRef.current?.click()} />
                <ActionButton icon="photo" label="Choose from Library" onClick={() => libraryRef.current?.click()} />
              </div>
            </div>
          </motion.div>
        )}

        {step.kind === 'processing' && (
          <motion.div key="proc" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Processing file={step.file} />
          </motion.div>
        )}

        {details && (
          <motion.div key="details" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.div
              className={`tile relative mx-auto mb-4 flex aspect-square w-full max-w-[300px] items-center justify-center overflow-hidden ${useCutout && details.cutout ? 'tile-floor' : ''}`}
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            >
              <ItemImage
                blob={useCutout ? details.cutout : null}
                fallback={details.photo}
                className={useCutout ? 'relative z-[1] h-[80%] w-[80%] -translate-y-[3%]' : 'h-full w-full'}
              />
            </motion.div>

            {details.warning ? (
              <div className="mb-5 flex items-start gap-2 rounded-[14px] bg-[#ff9500]/15 px-3.5 py-3 text-[14px]">
                <Icon name="warning" size={18} className="mt-px shrink-0 text-[#ff9500]" />
                <span>{details.warning}</span>
              </div>
            ) : (
              <div className="mb-5 flex items-center justify-between rounded-[18px] bg-fill px-4 py-2.5">
                <span className="text-[17px]">Remove Background</span>
                <Toggle on={useCutout} onChange={setUseCutout} label="Remove background" />
              </div>
            )}

            <ItemFields draft={draft} update={update} />
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  )
}
