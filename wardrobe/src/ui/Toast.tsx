import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useUI } from '../state/ui'
import { Icon } from './Icon'

/** Glass confirmation capsule that drops in from the top and leaves on its own. */
export function ToastHost() {
  const { toast, showToast } = useUI()

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => showToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast, showToast])

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center pt-safe">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.text}
            role={toast.error ? 'alert' : 'status'}
            initial={{ y: -40, opacity: 0, scale: 0.9 }}
            animate={{ y: 8, opacity: 1, scale: 1 }}
            exit={{ y: -40, opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="glass glass-strong pointer-events-auto mt-2 flex items-center gap-2.5 rounded-full py-2 pr-2 pl-4"
          >
            <Icon
              name={toast.error ? 'warning' : 'check'}
              size={18}
              strokeWidth={toast.error ? 2 : 2.6}
              className={toast.error ? 'shrink-0 text-[#ff9500]' : 'shrink-0'}
            />
            <span className="max-w-[280px] text-[15px] leading-tight font-semibold">{toast.text}</span>
            {toast.action ? (
              <button
                onClick={() => {
                  toast.action!.run()
                  showToast(null)
                }}
                className="press rounded-full bg-ink px-3.5 py-1.5 text-[15px] font-semibold text-on-ink"
              >
                {toast.action.label}
              </button>
            ) : (
              <span className="w-2" />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
