import type { SVGProps } from 'react'

/** SF Symbols–inspired line icons (original drawings, 24×24 grid). */
const paths = {
  hanger: (
    <>
      <path d="M12 7.2a2 2 0 1 1 2-2" />
      <path d="M12 7.2v1.3L3.4 15.1a1.4 1.4 0 0 0 .8 2.5h15.6a1.4 1.4 0 0 0 .8-2.5L12 8.5" />
    </>
  ),
  outfits: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
    </>
  ),
  sparkles: (
    <>
      <path d="M10 3.5l1.6 4.4 4.4 1.6-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6z" />
      <path d="M17.5 13.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2.6-1.5L14.2 2.5h-4.4l-.3 2.6a7.5 7.5 0 0 0-2.6 1.5l-2.3-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2.6 1.5l.3 2.6h4.4l.3-2.6a7.5 7.5 0 0 0 2.6-1.5l2.3 1 2-3.4z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
      <circle cx="12" cy="12.5" r="3.3" />
    </>
  ),
  photo: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="9.5" r="1.6" />
      <path d="M20.5 16l-5-5-8.5 8.5" />
    </>
  ),
  rows: (
    <>
      <rect x="3.5" y="4" width="17" height="4" rx="1.5" />
      <rect x="3.5" y="10" width="17" height="4" rx="1.5" />
      <rect x="3.5" y="16" width="17" height="4" rx="1.5" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="5.2" r="2.4" />
      <path d="M8.2 21v-6.4L6.6 14V10.4a2.6 2.6 0 0 1 2.6-2.6h5.6a2.6 2.6 0 0 1 2.6 2.6V14l-1.6.6V21" />
      <path d="M12 14.6V21" />
    </>
  ),
  canvas: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <rect x="7" y="7" width="5" height="6" rx="1" />
      <rect x="11" y="11" width="6" height="6" rx="1" />
    </>
  ),
  chevronRight: <path d="M9.5 5.5l6.5 6.5-6.5 6.5" />,
  rain: (
    <>
      <path d="M7.5 14.5h9.5a3.6 3.6 0 0 0 .5-7.15A5 5 0 0 0 7.3 6.5a4 4 0 0 0 .2 8z" />
      <path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5" />
    </>
  ),
  snow: (
    <>
      <path d="M12 3.5v17M4.6 7.75l14.8 8.5M4.6 16.25l14.8-8.5" />
      <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
    </>
  ),
  location: (
    <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11zM12 12.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5z" />
  ),
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  chevronLeft: <path d="M14.5 5.5L8 12l6.5 6.5" />,
  calendar: (
    <>
      <rect x="3.75" y="5" width="16.5" height="15" rx="3" />
      <path d="M3.75 9.5h16.5M8 3v3.5M16 3v3.5" />
      <path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01" strokeWidth="2.2" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  circleHalf: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" />
    </>
  ),
  tray: (
    <>
      <path d="M3.5 13.5l2.4-7.2A1.5 1.5 0 0 1 7.3 5.3h9.4a1.5 1.5 0 0 1 1.4 1l2.4 7.2v4.7a1.5 1.5 0 0 1-1.5 1.5h-14a1.5 1.5 0 0 1-1.5-1.5z" />
      <path d="M3.5 13.5h5l1 2h5l1-2h5" />
    </>
  ),
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.6a4.5 4.5 0 0 1-.5 8.9z" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" />,
  heartFill: (
    <path
      d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"
      fill="currentColor"
    />
  ),
  trash: (
    <>
      <path d="M4.5 6.5h15M9.5 6.5V4.8a.8.8 0 0 1 .8-.8h3.4a.8.8 0 0 1 .8.8v1.7" />
      <path d="M6.5 6.5l.9 12.1a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.1M10 10.5v6M14 10.5v6" />
    </>
  ),
  pencil: (
    <>
      <path d="M15.5 5.5l3 3L9 18l-4 1 1-4z" />
      <path d="M13.5 7.5l3 3" />
    </>
  ),
  filter: <path d="M4 7h16M7 12h10M10 17h4" />,
  xmark: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  wand: (
    <>
      <path d="M4.5 19.5l11-11 1.5 1.5-11 11z" />
      <path d="M15 4v2.5M18.8 5.2l-1.8 1.8M20 9h-2.5M12.5 6.5L11 5" />
    </>
  ),
  shuffle: (
    <>
      <path d="M3.5 7h3.2c2 0 3.2 1 4.3 2.8l2 3.4c1.1 1.8 2.3 2.8 4.3 2.8h3.2" />
      <path d="M3.5 17h3.2c1.5 0 2.5-.5 3.4-1.6M13.6 8.6c.9-1.1 1.9-1.6 3.4-1.6h3.5" />
      <path d="M18 4.5L20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  lockOpen: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 7.6-1.8" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 16.5v1.5A2 2 0 0 0 7 20h10a2 2 0 0 0 2-2v-1.5" />
    </>
  ),
  share: (
    <>
      <path d="M8.5 9H7a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17 9h-1.5" />
      <path d="M12 14.5V3.5M8.5 7L12 3.5 15.5 7" />
    </>
  ),
  restore: (
    <>
      <path d="M8.5 9H7a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17 9h-1.5" />
      <path d="M12 3.5v11M8.5 11L12 14.5 15.5 11" />
    </>
  ),
  shield: <path d="M12 3.5l7 2.8v5.2c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6.3z" />,
  undo: (
    <>
      <path d="M9 7.5L5 11.5l4 4" />
      <path d="M5 11.5h9a5 5 0 0 1 0 10h-3" />
    </>
  ),
  bringForward: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" fill="currentColor" fillOpacity=".25" />
      <path d="M15 5.5V5a1.5 1.5 0 0 0-1.5-1.5h-8A1.5 1.5 0 0 0 4 5v8.5A1.5 1.5 0 0 0 5.5 15H6" />
    </>
  ),
  sendBackward: (
    <>
      <rect x="4" y="4" width="11" height="11" rx="2" fill="currentColor" fillOpacity=".25" />
      <path d="M18 9h.5A1.5 1.5 0 0 1 20 10.5v8a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5V18" />
    </>
  ),
  bookmark: <path d="M7 4.5h10a.5.5 0 0 1 .5.5v14.5L12 16l-5.5 3.5V5a.5.5 0 0 1 .5-.5z" />,
  eraser: (
    <>
      <path d="M8.5 19.5h11" />
      <path d="M13.6 4.9a1.8 1.8 0 0 1 2.5 0l3 3a1.8 1.8 0 0 1 0 2.5l-8.6 8.6a1.8 1.8 0 0 1-1.3.5H7.4a1.8 1.8 0 0 1-1.3-.5l-1.6-1.6a1.8 1.8 0 0 1 0-2.5z" />
      <path d="M9.2 9.3l5.5 5.5" />
    </>
  ),
  brush: (
    <>
      <path d="M19.5 4.5c-2.5 1.2-6.5 5-8.6 7.6l1 1c2.6-2.1 6.4-6.1 7.6-8.6z" />
      <path d="M10.4 12.6c-1.9-.4-3.6 1-3.6 3 0 1.4-.8 2.6-2.3 3 2.6 1.3 6.6.6 7-2.4.2-1.3-.2-2.8-1.1-3.6z" />
    </>
  ),
  paste: (
    <>
      <path d="M9 4.5h6v2.5H9z" />
      <path d="M15 5.5h2.5A1.5 1.5 0 0 1 19 7v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V7a1.5 1.5 0 0 1 1.5-1.5H9" />
      <path d="M9 12h6M9 15.5h4" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4.5l8.5 14.5h-17z" />
      <path d="M12 10v4M12 16.8v.2" />
    </>
  ),
} as const

export type IconName = keyof typeof paths

export function Icon({ name, size = 24, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {paths[name]}
    </svg>
  )
}
