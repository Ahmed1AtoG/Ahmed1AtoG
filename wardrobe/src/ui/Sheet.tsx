import { AnimatePresence, motion, type PanInfo, useDragControls } from 'framer-motion'
import { type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  /** Left nav-bar button (e.g. Cancel); defaults to none */
  leading?: ReactNode
  /** Right nav-bar button; defaults to "Done" */
  trailing?: ReactNode
  /** Pinned below the scrolling content (e.g. a Save button) */
  footer?: ReactNode
  children: ReactNode
  label?: string
}

/**
 * Bottom sheet with a glass surface. Drag the grabber/header down to dismiss;
 * the body scrolls independently so long forms work on small phones.
 */
export function Sheet({ open, onClose, title, leading, trailing, footer, children, label }: SheetProps) {
  const drag = useDragControls()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose()
  }

  // Rendered into <body>, so a sheet opened from inside a screen still sits above the tab bar
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-black/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={title ?? label}
            className="glass glass-strong fixed inset-x-2 bottom-2 z-50 mx-auto flex max-h-[calc(100dvh-48px)] max-w-[560px] flex-col overflow-hidden"
            style={{ borderRadius: 'var(--radius-sheet)' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={onDragEnd}
          >
            <div className="shrink-0 touch-none" onPointerDown={(e) => drag.start(e)}>
              <div className="flex justify-center pt-2 pb-1">
                <div className="h-[5px] w-9 rounded-full bg-label-3" />
              </div>
              {(title || trailing !== undefined || leading) && (
                <div className="grid grid-cols-[1fr_auto_1fr] items-center px-4 pt-1 pb-3">
                  <div className="justify-self-start">{leading}</div>
                  <h2 className="truncate text-[17px] font-semibold">{title}</h2>
                  <div className="justify-self-end">
                    {trailing === undefined ? <SheetButton onClick={onClose}>Done</SheetButton> : trailing}
                  </div>
                </div>
              )}
            </div>
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
            {footer && (
              <div className="shrink-0 px-5 pt-2" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
                {footer}
              </div>
            )}
            {!footer && <div className="shrink-0" style={{ height: 'max(env(safe-area-inset-bottom), 8px)' }} />}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function SheetButton({
  children,
  onClick,
  prominent,
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  prominent?: boolean
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`press rounded-full px-3.5 py-1.5 text-[15px] font-semibold disabled:opacity-40 ${
        prominent ? 'bg-ink text-on-ink' : 'bg-fill'
      }`}
    >
      {children}
    </button>
  )
}
