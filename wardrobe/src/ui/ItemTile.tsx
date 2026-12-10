import { motion } from 'framer-motion'
import type { Item } from '../data/types'
import { CATEGORY_LABEL } from '../lib/filter'
import { ColorDots } from './Form'
import { Icon } from './Icon'
import { ItemImage } from './ItemImage'

/**
 * A garment resting on its plinth, with the name set underneath like a
 * catalog caption. Cutouts float with a contact shadow; plain photos fill.
 */
export function ItemTile({ item, onOpen }: { item: Item; onOpen: () => void }) {
  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      onClick={onOpen}
      aria-label={item.name}
      className="press flex flex-col text-left"
    >
      <div
        className={`tile flex aspect-square w-full items-center justify-center overflow-hidden ${item.cutout ? 'tile-floor' : ''}`}
      >
        <ItemImage
          item={item}
          className={item.cutout ? 'relative z-[1] h-[74%] w-[74%] -translate-y-[3%]' : 'h-full w-full'}
        />
        {item.favorite && (
          <Icon name="heartFill" size={16} className="absolute top-3 right-3 z-[2] text-[#ff2d55]" />
        )}
      </div>
      <div className="px-1.5 pt-2">
        <div className="truncate text-[15px] leading-5 font-semibold">{item.name}</div>
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13px] leading-[18px] text-label-2">
            {item.brand ?? CATEGORY_LABEL[item.category].one}
          </span>
          <ColorDots colors={item.colors.slice(0, 3)} small />
        </div>
      </div>
    </motion.button>
  )
}
