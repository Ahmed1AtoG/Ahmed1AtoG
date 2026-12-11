import type { CanvasLayer, Item } from '../data/types'
import { BASE_WIDTH } from '../lib/canvas'
import { Figure } from './Figure'
import { ItemImage } from './ItemImage'

/** One piece placed on a canvas: centered at (x, y), sized from the canvas width, rotated. */
export function LayerView({ layer, item, selected }: { layer: CanvasLayer; item: Item; selected?: boolean }) {
  return (
    <div
      data-layer={layer.itemId}
      className="absolute"
      style={{
        left: `${layer.x * 100}%`,
        top: `${layer.y * 100}%`,
        width: `${BASE_WIDTH * layer.scale * 100}%`,
        transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
        zIndex: layer.z + 1,
        outline: selected ? '1.5px dashed var(--label-2)' : undefined,
        outlineOffset: 6,
        borderRadius: 8,
      }}
    >
      <ItemImage item={item} className={`block h-auto w-full ${item.cutout ? '' : 'rounded-[12px]'}`} />
    </div>
  )
}

/** Read-only canvas, for gallery cards and the outfit sheet. */
export function LayersView({ layers, items, figure }: { layers: CanvasLayer[]; items: Item[]; figure?: boolean }) {
  return (
    <div className="relative isolate aspect-[4/5] w-full">
      {figure && <Figure />}
      {layers.map((l) => {
        const item = items.find((i) => i.id === l.itemId)
        return item ? <LayerView key={l.itemId} layer={l} item={item} /> : null
      })}
    </div>
  )
}
