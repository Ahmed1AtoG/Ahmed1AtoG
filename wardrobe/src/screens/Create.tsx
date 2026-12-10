import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import type { OutfitMode } from '../data/types'
import { SegmentedControl } from '../ui/Controls'
import { Glass } from '../ui/Glass'
import { Icon } from '../ui/Icon'
import { Screen } from '../ui/Screen'

const ROWS = ['Tops', 'Bottoms', 'Shoes', 'Accessories']

export function CreateScreen({ hidden }: { hidden: boolean }) {
  const [mode, setMode] = useState<OutfitMode>('rows')

  return (
    <Screen
      title="Create"
      hidden={hidden}
      header={
        <div className="mb-5">
          <SegmentedControl
            value={mode}
            onChange={setMode}
            options={[
              { value: 'rows', label: 'Mix & Match', icon: 'rows' },
              { value: 'canvas', label: 'Canvas', icon: 'canvas' },
            ]}
          />
        </div>
      }
    >
      <AnimatePresence mode="wait">
        {mode === 'rows' ? (
          <motion.div
            key="rows"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="space-y-3"
          >
            {ROWS.map((r) => (
              <Glass key={r} className="flex h-[120px] items-center justify-center rounded-[var(--radius-card)]">
                <span className="text-[15px] text-label-2">{r}</span>
              </Glass>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="canvas"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
          >
            <Glass className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] text-label-2">
              <Icon name="canvas" size={40} strokeWidth={1.4} />
              <span className="text-[15px]">Drag pieces here to style a flat-lay</span>
            </Glass>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  )
}
