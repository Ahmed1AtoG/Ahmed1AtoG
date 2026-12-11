import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { colorName, type NamedColor, PALETTE } from '../lib/color'
import { Icon } from './Icon'

export function FieldLabel({ children }: { children: ReactNode }) {
  return <h3 className="mb-2.5 px-1 text-[15px] font-semibold">{children}</h3>
}

export function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="mb-5">
      <FieldLabel>{label}</FieldLabel>
      {children}
    </section>
  )
}

export function TextField({
  value,
  onChange,
  placeholder,
  label,
  inputMode,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  label: string
  inputMode?: 'text' | 'decimal'
}) {
  return (
    <input
      aria-label={label}
      inputMode={inputMode}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-[12px] bg-fill px-3.5 py-[11px] text-[17px] text-label outline-none placeholder:text-label-3 focus:ring-2 focus:ring-tint/50"
    />
  )
}

/** Wrapping pill choices; single or multi select. */
export function Chips<T extends string>({
  options,
  selected,
  onToggle,
}: {
  options: { value: T; label: string }[]
  selected: T[]
  onToggle: (v: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o.value)
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o.value)}
            className={`press rounded-full px-3.5 py-[7px] text-[15px] font-medium transition-colors ${
              on ? 'bg-ink text-on-ink' : 'bg-fill text-label'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Palette swatches; selected ones get a ring and check mark. */
export function ColorPicker({
  selected,
  onToggle,
  palette = PALETTE,
}: {
  selected: string[]
  onToggle: (hex: string) => void
  /** Limit the choice, e.g. to colors that exist in the closet */
  palette?: NamedColor[]
}) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {palette.map((c) => {
        const on = selected.includes(c.hex)
        const light = ['White', 'Beige', 'Yellow', 'Light Blue', 'Pink'].includes(c.name)
        return (
          <button
            key={c.hex}
            type="button"
            aria-label={c.name}
            aria-pressed={on}
            title={c.name}
            onClick={() => onToggle(c.hex)}
            className="press relative h-9 w-9 rounded-full"
            style={{
              background: c.hex,
              boxShadow: on
                ? `0 0 0 2.5px var(--bg-elevated), 0 0 0 4.5px var(--ink)`
                : 'inset 0 0 0 0.5px rgb(0 0 0 / 0.15)',
            }}
          >
            {on && (
              <Icon
                name="check"
                size={18}
                strokeWidth={2.8}
                className="absolute inset-0 m-auto"
                style={{ color: light ? '#000' : '#fff' }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Small color dots with names, for read-only display. */
export function ColorDots({ colors, withNames, small }: { colors: string[]; withNames?: boolean; small?: boolean }) {
  return (
    <div className={`flex shrink-0 flex-wrap items-center gap-y-1.5 ${small ? 'gap-x-1' : 'gap-x-3'}`}>
      {colors.map((hex) => (
        <span key={hex} className="flex items-center gap-1.5">
          <span
            className={`rounded-full ${small ? 'h-2 w-2' : 'h-3 w-3'}`}
            style={{ background: hex, boxShadow: 'inset 0 0 0 0.5px rgb(0 0 0 / 0.2)' }}
          />
          {withNames && <span className="text-[15px] text-label-2">{colorName(hex)}</span>}
        </span>
      ))}
    </div>
  )
}

/** iOS switch */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 ${
        on ? 'bg-[#34c759]' : 'bg-fill-2'
      }`}
    >
      <motion.span
        className="absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_3px_1px_rgb(0_0_0/0.06)]"
        animate={{ x: on ? 20 : 0 }}
        transition={{ type: 'spring', stiffness: 600, damping: 35 }}
      />
    </button>
  )
}
