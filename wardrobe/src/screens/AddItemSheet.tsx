import { useUI } from '../state/ui'
import { Icon, type IconName } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'

function BigOption({ icon, label, sub }: { icon: IconName; label: string; sub: string }) {
  return (
    <button className="press flex flex-1 flex-col items-center gap-2 rounded-[var(--radius-card)] bg-fill px-3 py-6">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tint text-white">
        <Icon name={icon} size={28} />
      </span>
      <span className="text-[17px] font-semibold">{label}</span>
      <span className="text-[13px] text-label-2">{sub}</span>
    </button>
  )
}

export function AddItemSheet() {
  const { addSheetOpen, setAddSheetOpen } = useUI()

  return (
    <Sheet open={addSheetOpen} onClose={() => setAddSheetOpen(false)} title="Add Item">
      <div className="flex gap-3 pb-3">
        <BigOption icon="camera" label="Camera" sub="Take a photo" />
        <BigOption icon="photo" label="Library" sub="Choose a photo" />
      </div>
      <p className="pb-2 text-center text-[13px] text-label-2">
        Tip: lay the piece flat on a plain surface in good light.
      </p>
    </Sheet>
  )
}
