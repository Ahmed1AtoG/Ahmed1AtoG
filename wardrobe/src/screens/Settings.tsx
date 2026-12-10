import { useItems, useOutfits } from '../data/hooks'
import { useUI } from '../state/ui'
import { ListGroup, ListRow, SegmentedControl } from '../ui/Controls'
import { Screen } from '../ui/Screen'

export function SettingsScreen({ hidden }: { hidden: boolean }) {
  const { theme, setTheme } = useUI()
  const items = useItems()
  const outfits = useOutfits()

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

      <ListGroup header="Library" footer="Everything is stored privately on this device.">
        <ListRow icon="hanger" iconBg="#ff9500" label="Items" detail={String(items?.length ?? 0)} />
        <ListRow icon="outfits" iconBg="#af52de" label="Outfits" detail={String(outfits?.length ?? 0)} />
      </ListGroup>

      <ListGroup header="Data" footer="Backup and iCloud-style sync are coming in a later update.">
        <ListRow icon="tray" iconBg="#34c759" label="Export Backup" detail="Soon" />
        <ListRow icon="cloud" iconBg="#007aff" label="Sync" detail="Off" />
      </ListGroup>

      <p className="text-center text-[13px] text-label-2">Wardrobe 0.2.0</p>
    </Screen>
  )
}
