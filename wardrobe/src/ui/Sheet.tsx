import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import { type ReactNode, useEffect } from 'react'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

/** Bottom sheet with a glass surface, grabber, and swipe-down-to-dismiss. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-black/25"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={title}
            className="glass glass-strong fixed inset-x-2 bottom-2 z-50 mx-auto max-w-[560px] overflow-hidden"
            style={{ borderRadius: 'var(--radius-sheet)', paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={onDragEnd}
          >
            <div className="flex justify-center pt-2 pb-1">
              <div className="h-[5px] w-9 rounded-full bg-label-3" />
            </div>
            {title && (
              <div className="flex items-center justify-between px-5 pt-1 pb-3">
                <h2 className="text-[17px] font-semibold">{title}</h2>
                <button onClick={onClose} className="press rounded-full bg-fill px-3 py-1 text-[15px] font-medium">
                  Done
                </button>
              </div>
            )}
            <div className="px-5">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
