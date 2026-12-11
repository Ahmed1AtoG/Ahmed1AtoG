import type { CSSProperties } from 'react'
import type { Item } from '../data/types'
import { useBlobUrl } from '../lib/useBlobUrl'

/**
 * Shows the cutout floating with a soft contact shadow, or the original
 * photo (cropped to fill) when there is no cutout.
 */
export function ItemImage({
  item,
  blob,
  fallback,
  className = '',
  contain,
  style,
}: {
  item?: Pick<Item, 'cutout' | 'photo' | 'name'>
  blob?: Blob | null
  fallback?: Blob | null
  className?: string
  /** Fit a plain photo inside the box instead of cropping it to fill */
  contain?: boolean
  style?: CSSProperties
}) {
  const cutout = blob !== undefined ? blob : (item?.cutout ?? null)
  const photo = fallback !== undefined ? fallback : (item?.photo ?? null)
  const url = useBlobUrl(cutout ?? photo)
  if (!url) return <div className={className} />

  return cutout ? (
    <img
      src={url}
      alt={item?.name ?? ''}
      draggable={false}
      style={style}
      className={`object-contain drop-shadow-[0_10px_14px_rgb(0_0_0/0.18)] ${className}`}
    />
  ) : (
    <img
      src={url}
      alt={item?.name ?? ''}
      draggable={false}
      style={style}
      className={`${contain ? 'object-contain' : 'object-cover'} ${className}`}
    />
  )
}
