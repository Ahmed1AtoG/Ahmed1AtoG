import { useOutfits } from '../data/hooks'
import { useUI } from '../state/ui'
import { EmptyState, PrimaryButton } from '../ui/Controls'
import { Screen } from '../ui/Screen'

export function OutfitsScreen({ hidden }: { hidden: boolean }) {
  const outfits = useOutfits()
  const setTab = useUI((s) => s.setTab)

  return (
    <Screen title="Outfits" hidden={hidden}>
      {outfits && outfits.length === 0 && (
        <EmptyState
          icon="outfits"
          title="No outfits yet"
          message="Mix and match pieces from your closet, then save your favorite looks here."
          action={
            <PrimaryButton icon="sparkles" onClick={() => setTab('create')}>
              Create an Outfit
            </PrimaryButton>
          }
        />
      )}
    </Screen>
  )
}
