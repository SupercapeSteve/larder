import { useId, type ReactNode } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { Link } from '@/components/Link'

/* ── Screen hero ──────────────────────────────────────────────────────────── */

/** The gradient banner at the top of a screen, in the Siri guide's style. */
export function ScreenHero({
  eyebrow,
  title,
  subtitle,
  leading,
  children,
}: {
  eyebrow?: string
  title: ReactNode
  subtitle?: ReactNode
  /** Shown left of the title, e.g. an avatar. */
  leading?: ReactNode
  /** Extra content under the title, e.g. an avatar stack. */
  children?: ReactNode
}) {
  return (
    <section className="hero p-5 min-[380px]:p-6">
      <div className="flex items-center gap-4">
        {leading}
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/70">{eyebrow}</p>
          ) : null}
          <h2 className="mt-0.5 break-words text-2xl font-bold leading-tight tracking-tight">{title}</h2>
          {subtitle ? <p className="mt-1 text-sm text-white/80">{subtitle}</p> : null}
        </div>
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </section>
  )
}

/* ── Navigation row ───────────────────────────────────────────────────────── */

export type TileTone = 'green' | 'blue' | 'purple' | 'orange' | 'pink' | 'red' | 'slate' | 'accent'

/** An iOS Settings-style row: coloured icon tile, title, subtitle, chevron. */
export function NavRow({
  to,
  icon,
  tone,
  title,
  subtitle,
}: {
  to: string
  icon: ReactNode
  tone: TileTone
  title: string
  subtitle?: string
}) {
  return (
    <Link to={to} className="nav-row flex items-center gap-3 px-4 py-3">
      <span className={`icon-tile tile-${tone}`} aria-hidden>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[0.9375rem] font-medium text-larder-950 dark:text-larder-50">{title}</span>
        {subtitle ? <span className="text-xs text-larder-600 dark:text-larder-400">{subtitle}</span> : null}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-larder-400" aria-hidden />
    </Link>
  )
}

/** Wraps NavRows in one grouped card, like an iOS Settings group. */
export function NavGroup({ children }: { children: ReactNode }) {
  return <div className="card divide-y divide-larder-200 overflow-hidden dark:divide-larder-800">{children}</div>
}

/* ── Section ──────────────────────────────────────────────────────────────── */

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-1 px-1 text-[1.05rem] font-bold tracking-tight text-larder-950 dark:text-larder-50">
        {title}
      </h2>
      {description ? (
        <p className="mb-2 px-1 text-xs text-larder-600 dark:text-larder-400">{description}</p>
      ) : null}
      <div className="card divide-y divide-larder-200 overflow-hidden dark:divide-larder-800">
        {children}
      </div>
    </section>
  )
}

/* ── Toggle row ───────────────────────────────────────────────────────────── */

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-sm font-medium text-larder-950 dark:text-larder-50">
          {label}
        </label>
        {description ? (
          <span id={`${id}-desc`} className="mt-0.5 block text-xs text-larder-600 dark:text-larder-400">
            {description}
          </span>
        ) : null}
      </span>

      <Switch id={id} checked={checked} onChange={onChange} describedBy={description ? `${id}-desc` : undefined} />
    </div>
  )
}

/**
 * An iOS-style switch. The button is an invisible 44px tap target; the visible
 * 51x31 track sits centred inside it (sizing the track itself to the tap target
 * stretched it into a lozenge with an off-centre knob).
 */
export function Switch({
  id,
  checked,
  onChange,
  describedBy,
  label,
}: {
  id?: string
  checked: boolean
  onChange: (next: boolean) => void
  describedBy?: string
  label?: string
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className="switch tap -my-1.5 shrink-0 rounded-full"
    >
      <span aria-hidden className="switch-track" data-on={checked ? '' : undefined}>
        <span className="switch-knob" />
      </span>
    </button>
  )
}

/* ── Choice row (radio group) ─────────────────────────────────────────────── */

export type Choice<T extends string> = {
  value: T
  label: string
  hint?: string
}

export function ChoiceRow<T extends string>({
  label,
  description,
  value,
  choices,
  onChange,
}: {
  label: string
  description?: string
  value: T
  choices: ReadonlyArray<Choice<T>>
  onChange: (next: T) => void
}) {
  const id = useId()
  return (
    <fieldset className="px-4 py-3">
      <legend className="text-sm font-medium text-larder-950 dark:text-larder-50">{label}</legend>
      {description ? (
        <p className="mt-0.5 text-xs text-larder-600 dark:text-larder-400">{description}</p>
      ) : null}

      <div className="mt-3 flex flex-col gap-1.5 sm:flex-row" role="radiogroup" aria-labelledby={id}>
        <span id={id} className="sr-only">
          {label}
        </span>
        {choices.map((choice) => {
          const selected = choice.value === value
          return (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(choice.value)}
              className={`tap flex-1 justify-between gap-2 rounded-xl border px-3 text-sm transition-colors sm:justify-center ${
                selected
                  ? 'border-larder-600 bg-larder-600 font-semibold text-white dark:border-larder-500 dark:bg-larder-500 dark:text-larder-950'
                  : 'border-larder-300 bg-white text-larder-800 hover:bg-larder-100 dark:border-larder-700 dark:bg-larder-900 dark:text-larder-100 dark:hover:bg-larder-800'
              }`}
            >
              <span className="flex flex-col items-start sm:items-center">
                <span>{choice.label}</span>
                {choice.hint ? (
                  <span className={`text-[11px] font-normal ${selected ? 'opacity-80' : 'opacity-70'}`}>
                    {choice.hint}
                  </span>
                ) : null}
              </span>
              {selected ? <Check className="h-4 w-4 shrink-0 sm:hidden" aria-hidden /> : null}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/* ── Static info row ──────────────────────────────────────────────────────── */

export function InfoRow({
  icon,
  label,
  value,
}: {
  icon?: ReactNode
  label: string
  value: ReactNode
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      {icon ? <span className="shrink-0 text-larder-500">{icon}</span> : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs text-larder-600 dark:text-larder-400">{label}</span>
        <span className="truncate text-sm font-medium text-larder-950 dark:text-larder-50">
          {value}
        </span>
      </span>
    </div>
  )
}
