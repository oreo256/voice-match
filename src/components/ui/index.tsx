import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { UserFacingError } from '../../lib/audio/micErrors'
import { Icon, type IconName } from './Icon'

export function Card({
  children,
  className = '',
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article' | 'li'
  'aria-labelledby'?: string
}) {
  return (
    <Tag className={`rounded-2xl border border-border bg-surface p-4 sm:p-5 ${className}`} {...rest}>
      {children}
    </Tag>
  )
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="mb-3 text-base font-semibold tracking-tight text-text">
      {children}
    </h2>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-chest text-[#06101f] hover:brightness-110 disabled:brightness-75',
  secondary: 'border border-border-strong bg-surface-2 text-text hover:bg-surface-3',
  ghost: 'text-muted hover:bg-surface-2 hover:text-text',
  danger: 'border border-danger/50 bg-danger/10 text-danger hover:bg-danger/20',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  icon?: IconName
  size?: 'md' | 'sm'
}

export function Button({ variant = 'secondary', icon, size = 'md', className = '', children, type = 'button', ...rest }: ButtonProps) {
  const sizing = size === 'sm' ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-4 text-sm sm:text-base'
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${sizing} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} />}
      {children}
    </button>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'chest' | 'falsetto' | 'comfort' | 'warn' | 'danger'
}) {
  const tones = {
    neutral: 'border-border-strong bg-surface-2 text-muted',
    chest: 'border-chest/40 bg-chest/15 text-[#9bbcff]',
    falsetto: 'border-falsetto/40 bg-falsetto/15 text-[#c9b3ff]',
    comfort: 'border-comfort/40 bg-comfort/15 text-[#6ee7b7]',
    warn: 'border-warn/40 bg-warn/10 text-warn',
    danger: 'border-danger/40 bg-danger/10 text-danger',
  } as const
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}

type NoticeTone = 'info' | 'warn' | 'danger' | 'success'

const NOTICE_STYLES: Record<NoticeTone, { box: string; icon: IconName }> = {
  info: { box: 'border-chest/30 bg-chest/10', icon: 'info' },
  warn: { box: 'border-warn/40 bg-warn/10', icon: 'alert' },
  danger: { box: 'border-danger/40 bg-danger/10', icon: 'alert' },
  success: { box: 'border-comfort/40 bg-comfort/10', icon: 'check' },
}

export function Notice({
  tone = 'info',
  title,
  children,
  role,
}: {
  tone?: NoticeTone
  title?: string
  children?: ReactNode
  role?: 'alert' | 'status'
}) {
  const style = NOTICE_STYLES[tone]
  const iconColor = { info: 'text-chest', warn: 'text-warn', danger: 'text-danger', success: 'text-comfort' }[tone]
  return (
    <div role={role} className={`flex gap-3 rounded-xl border p-3.5 text-sm leading-relaxed ${style.box}`}>
      <Icon name={style.icon} className={`mt-0.5 shrink-0 ${iconColor}`} />
      <div className="min-w-0">
        {title && <p className="font-semibold text-text">{title}</p>}
        {children && <div className="text-text/90">{children}</div>}
      </div>
    </div>
  )
}

/** 原因と対処方法を並べて表示するエラー表示。 */
export function ErrorNotice({ error }: { error: UserFacingError }) {
  return (
    <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm leading-relaxed">
      <div className="flex items-start gap-3">
        <Icon name="alert" className="mt-0.5 shrink-0 text-danger" />
        <div className="min-w-0">
          <p className="font-semibold text-text">{error.title}</p>
          <p className="mt-1 text-text/90">
            <span className="font-medium text-muted">原因: </span>
            {error.cause}
          </p>
          <p className="mt-2 font-medium text-muted">対処方法</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-text/90">
            {error.remedy.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (value: T) => void
  options: ReadonlyArray<{ value: T; label: string }>
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-surface-2 p-1">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`min-h-9 rounded-lg px-3 text-sm font-medium transition ${
              selected ? 'bg-surface-3 text-text shadow-sm' : 'text-muted hover:text-text'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function Legend({ items }: { items: ReadonlyArray<{ color: string; label: string }> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm" style={{ background: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border-strong bg-surface/60 p-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{children}</div>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}
