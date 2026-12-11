import { useItems } from './data/hooks'
import { useClosetAmbient } from './lib/ambient'
import { useApplyTheme } from './lib/theme'
import { AddItemSheet } from './screens/AddItemSheet'
import { CalendarScreen } from './screens/Calendar'
import { ClosetScreen } from './screens/Closet'
import { CreateScreen } from './screens/Create'
import { DaySheet } from './screens/DaySheet'
import { FilterSheet } from './screens/FilterSheet'
import { ItemDetailSheet } from './screens/ItemDetailSheet'
import { OutfitDetailSheet } from './screens/OutfitDetailSheet'
import { OutfitsScreen } from './screens/Outfits'
import { SettingsScreen } from './screens/Settings'
import { useUI } from './state/ui'
import { GlassFilterDefs } from './ui/Glass'
import { TabBar } from './ui/TabBar'
import { ToastHost } from './ui/Toast'

export default function App() {
  useApplyTheme()
  useClosetAmbient(useItems())
  const tab = useUI((s) => s.tab)

  return (
    <div className="relative h-full overflow-hidden">
      <GlassFilterDefs />
      <div className="ambient" />
      {/* All tabs stay mounted so each keeps its scroll position, like iOS */}
      <ClosetScreen hidden={tab !== 'closet'} />
      <OutfitsScreen hidden={tab !== 'outfits'} />
      <CreateScreen hidden={tab !== 'create'} />
      <CalendarScreen hidden={tab !== 'calendar'} />
      <SettingsScreen hidden={tab !== 'settings'} />
      <TabBar />
      <AddItemSheet />
      <ItemDetailSheet />
      <FilterSheet />
      <OutfitDetailSheet />
      <DaySheet />
      <ToastHost />
    </div>
  )
}
