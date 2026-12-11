import type { CanvasLayer, Item } from '../data/types'
import { flatLay } from '../lib/flatlay'
import { useAspects } from '../lib/useAspects'
import { ItemImage } from './ItemImage'
import { LayersView } from './LayerView'

/**
 * An outfit in a 4:5 frame: the hand-made arrangement for canvas outfits,
 * otherwise a flat-lay of the pieces.
 */
export function OutfitCollage({
  items,
  layers,
  figure,
  className = '',
}: {
  items: Item[]
  layers?: CanvasLayer[]
  /** Show the mannequin behind a canvas arrangement */
  figure?: boolean
  className?: string
}) {
  const { aspects, ready } = useAspects(items)
  const live = layers?.filter((l) => items.some((i) => i.id === l.itemId))
  if (live?.length) return <LayersView layers={live} items={items} figure={figure} />
  // Sizes depend on each photo's shape, so wait for them rather than jump
  const slots = flatLay(items, aspects)
  return (
    <div
      className={`relative aspect-[4/5] w-full transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
    >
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
