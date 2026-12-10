import { useApplyTheme } from './lib/theme'
import { AddItemSheet } from './screens/AddItemSheet'
import { ClosetScreen } from './screens/Closet'
import { CreateScreen } from './screens/Create'
import { FilterSheet } from './screens/FilterSheet'
import { ItemDetailSheet } from './screens/ItemDetailSheet'
import { OutfitsScreen } from './screens/Outfits'
import { SettingsScreen } from './screens/Settings'
import { useUI } from './state/ui'
import { GlassFilterDefs } from './ui/Glass'
import { TabBar } from './ui/TabBar'

export default function App() {
  useApplyTheme()
  const tab = useUI((s) => s.tab)

  return (
    <div className="relative h-full overflow-hidden">
      <GlassFilterDefs />
      <div className="ambient" />
      {/* All tabs stay mounted so each keeps its scroll position, like iOS */}
      <ClosetScreen hidden={tab !== 'closet'} />
      <OutfitsScreen hidden={tab !== 'outfits'} />
      <CreateScreen hidden={tab !== 'create'} />
      <SettingsScreen hidden={tab !== 'settings'} />
      <TabBar />
      <AddItemSheet />
      <ItemDetailSheet />
      <FilterSheet />
    </div>
  )
}
