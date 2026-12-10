import type { HTMLAttributes } from 'react'

type GlassProps = HTMLAttributes<HTMLDivElement> & {
  strong?: boolean
  /** Opt into real refraction where the browser supports it */
  refract?: boolean
}

export function Glass({ strong, refract, className = '', ...rest }: GlassProps) {
  return (
    <div
      className={`glass ${strong ? 'glass-strong' : ''} ${refract ? 'glass-refract' : ''} ${className}`}
      {...rest}
    />
  )
}

/**
 * SVG displacement filter used by `.refraction .glass-refract`.
 * A smooth noise map bends the backdrop like a thick lens edge.
 */
export function GlassFilterDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <filter id="liquid-glass" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="38" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}
