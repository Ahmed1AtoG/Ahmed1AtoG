import { FIGURE_BODY, FIGURE_BOX, FIGURE_HEAD } from '../lib/figure'

/** The mannequin behind the pieces on a canvas: fills its 4:5 frame, never takes touches. */
export function Figure() {
  return (
    <svg
      viewBox={`0 0 ${FIGURE_BOX.w} ${FIGURE_BOX.h}`}
      className="pointer-events-none absolute inset-0 h-full w-full text-label"
      aria-hidden="true"
      style={{ zIndex: 0 }}
    >
      <g fill="currentColor" fillOpacity={0.09} stroke="currentColor" strokeOpacity={0.16} strokeWidth={1.5}>
        <ellipse cx={FIGURE_HEAD.cx} cy={FIGURE_HEAD.cy} rx={FIGURE_HEAD.rx} ry={FIGURE_HEAD.ry} />
        <path d={FIGURE_BODY} strokeLinejoin="round" />
      </g>
    </svg>
  )
}
