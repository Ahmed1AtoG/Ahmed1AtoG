import type { Item } from '../data/types'
import { flatLay } from '../lib/flatlay'
import { ItemImage } from './ItemImage'

/** Live flat-lay of an outfit's pieces in a 4:5 frame. */
export function OutfitCollage({ items, className = '' }: { items: Item[]; className?: string }) {
  const slots = flatLay(items)
  return (
    <div className={`relative aspect-[4/5] w-full ${className}`}>
      {slots.map((s) => {
        const item = items.find((i) => i.id === s.itemId)!
        return (
          <div
            key={s.itemId}
            className="absolute flex items-center justify-center"
            style={{
              left: `${(s.x - s.w / 2) * 100}%`,
              top: `${(s.y - s.h / 2) * 100}%`,
              width: `${s.w * 100}%`,
              height: `${s.h * 100}%`,
              zIndex: Math.round(s.z * 2),
            }}
          >
            <ItemImage item={item} className={`h-full w-full ${item.cutout ? '' : 'rounded-[14px]'}`} contain />
          </div>
        )
      })}
    </div>
  )
}
