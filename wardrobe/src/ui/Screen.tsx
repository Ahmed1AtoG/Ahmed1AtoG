import { motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { type ReactNode, useRef, useState } from 'react'

interface ScreenProps {
  title: string
  /** Quiet line under the large title, e.g. a count */
  subtitle?: string
  /** Right-side buttons in the nav bar */
  actions?: ReactNode
  /**
   * Replaces the large title with a control in the nav bar (like an iOS title
   * view), for screens that need the height, such as the outfit builder.
   */
  titleView?: ReactNode
  /** Content pinned under the large title (e.g. search, chips) */
  header?: ReactNode
  children: ReactNode
  hidden?: boolean
}

/**
 * A tab's scroll container with an iOS large title that collapses into a
 * compact glass navigation bar as you scroll.
 */
export function Screen({ title, subtitle, actions, titleView, header, children, hidden }: ScreenProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollY } = useScroll({ container: ref })
  const [collapsed, setCollapsed] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => setCollapsed(!titleView && y > 44))

  return (
    <motion.div
      ref={ref}
      layoutScroll
      className="no-scrollbar absolute inset-0 z-10 overflow-y-auto"
      style={{ display: hidden ? 'none' : undefined }}
    >
      {/* Compact nav bar */}
      <div className="pointer-events-none sticky top-0 z-30 h-0">
        <motion.div
          aria-hidden={!collapsed}
          className={`glass flex items-center justify-center pt-safe ${collapsed ? 'pointer-events-auto' : ''}`}
          style={{ borderRadius: 0, borderWidth: '0 0 0.5px 0' }}
          initial={false}
          animate={{ opacity: collapsed ? 1 : 0, y: collapsed ? 0 : -8 }}
          transition={{ duration: 0.2 }}
        >
          <div className="flex h-11 items-center text-[17px] font-semibold">{title}</div>
        </motion.div>
      </div>

      <div className="relative mx-auto max-w-[900px] px-4 pt-safe">
        <div className={`flex items-center gap-2 ${titleView ? 'mt-1 mb-2 h-12' : 'h-11 justify-end'}`}>
          {titleView && <div className="min-w-0 flex-1">{titleView}</div>}
          {actions}
        </div>
        <h1
          className={
            titleView ? 'sr-only' : `text-[34px] leading-[41px] font-bold tracking-tight ${subtitle ? '' : 'mb-3'}`
          }
        >
          {title}
        </h1>
        {subtitle && !titleView && <p className="mb-3 text-[15px] text-label-2">{subtitle}</p>}
        {header}
        <div className="pb-36">{children}</div>
      </div>
    </motion.div>
  )
}
