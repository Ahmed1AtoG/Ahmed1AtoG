import { motion } from 'framer-motion'
import { type ReactNode, useId } from 'react'
import { Icon, type IconName } from './Icon'

/** iOS segmented control with a sliding thumb. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon?: IconName }[]
  value: T
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <div className="flex rounded-[10px] bg-fill p-[2px]" role="tablist">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className="relative flex flex-1 items-center justify-center gap-1.5 py-[6px] text-[13px] font-medium"
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[8px] bg-[var(--seg-thumb)] shadow-[0_3px_8px_rgb(0_0_0/0.12),0_3px_1px_rgb(0_0_0/0.04)]"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            {o.icon && <Icon name={o.icon} size={16} className="relative" />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Inset grouped list, as in iOS Settings. */
export function ListGroup({ header, footer, children }: { header?: string; footer?: string; children: ReactNode }) {
  return (
    <section className="mb-7">
      {header && <h3 className="mb-2 px-4 text-[15px] font-semibold">{header}</h3>}
      <div className="glass glass-strong overflow-hidden rounded-[var(--radius-card)] [&>*+*]:border-t [&>*+*]:border-separator">
        {children}
      </div>
      {footer && <p className="mt-1.5 px-4 text-[13px] text-label-2">{footer}</p>}
    </section>
  )
}

export function ListRow({
  icon,
  iconBg = 'var(--tint)',
  avatar,
  label,
  detail,
  onClick,
  trailing,
}: {
  icon?: IconName
  iconBg?: string
  /** In place of the icon, e.g. a profile's initial */
  avatar?: ReactNode
  label: string
  detail?: string
  onClick?: () => void
  trailing?: ReactNode
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className="flex w-full items-center gap-3 px-4 py-[11px] text-left active:bg-fill">
      {avatar}
      {icon && (
        <span
          className="flex h-[29px] w-[29px] shrink-0 items-center justify-center rounded-[7px] text-white"
          style={{ background: iconBg }}
        >
          <Icon name={icon} size={18} />
        </span>
      )}
      <span className="flex-1 text-[17px]">{label}</span>
      {detail && <span className="text-[17px] text-label-2">{detail}</span>}
      {trailing}
      {onClick && !trailing && <Icon name="chevronRight" size={16} className="text-label-3" />}
    </Tag>
  )
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName
  title: string
  message: string
  action?: ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className="flex flex-col items-center px-8 pt-20 text-center"
    >
      <div className="glass mb-5 flex h-24 w-24 items-center justify-center rounded-[30px] text-label-2">
        <Icon name={icon} size={44} strokeWidth={1.4} />
      </div>
      <h2 className="mb-1.5 text-[22px] font-bold tracking-tight">{title}</h2>
      <p className="mb-6 max-w-[300px] text-[15px] leading-snug text-label-2">{message}</p>
      {action}
    </motion.div>
  )
}

export function PrimaryButton({
  children,
  onClick,
  icon,
}: {
  children: ReactNode
  onClick?: () => void
  icon?: IconName
}) {
  return (
    <button
      onClick={onClick}
      className="press flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-[17px] font-semibold text-on-ink shadow-[0_8px_24px_rgb(0_0_0/0.18)]"
    >
      {icon && <Icon name={icon} size={20} strokeWidth={2.2} />}
      {children}
    </button>
  )
}
