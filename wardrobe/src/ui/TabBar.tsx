import { motion } from 'framer-motion'
import { type Tab, useUI } from '../state/ui'
import { Glass } from './Glass'
import { Icon, type IconName } from './Icon'

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'closet', label: 'Closet', icon: 'hanger' },
  { id: 'outfits', label: 'Outfits', icon: 'outfits' },
  { id: 'create', label: 'Create', icon: 'sparkles' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
]

/** iOS 26–style floating glass tab bar with a separate circular action button. */
export function TabBar() {
  const { tab, setTab, setAddSheetOpen } = useUI()

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex items-end justify-center gap-3 px-4 pb-safe"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 14px)' }}
    >
      <Glass refract className="flex flex-1 max-w-[420px] items-center rounded-full p-1">
        {TABS.map((t) => {
          const active = t.id === tab
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 transition-colors duration-200 ${
                active ? 'text-ink' : 'text-label-2'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="tab-bubble"
                  className="absolute inset-0 rounded-full bg-fill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <motion.span
                className="relative"
                animate={{ scale: active ? 1.08 : 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 25 }}
              >
                <Icon name={t.icon} size={23} />
              </motion.span>
              <span className={`relative text-[10px] tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>{t.label}</span>
            </button>
          )
        })}
      </Glass>

      <Glass refract className="press shrink-0 rounded-full">
        <button
          onClick={() => setAddSheetOpen(true)}
          aria-label="Add item"
          className="flex h-[58px] w-[58px] items-center justify-center text-label"
        >
          <Icon name="plus" size={26} strokeWidth={2.2} />
        </button>
      </Glass>
    </nav>
  )
}
