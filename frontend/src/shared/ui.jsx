import { forwardRef, useEffect, useRef } from 'react'

export { ASSETS, FIATS, PAYMENTS } from './constants'

/* ---------- Кнопки і поля ---------- */
const btn = {
  primary: 'bg-accent text-accent-ink hover:brightness-110',
  ghost: 'border border-line text-ink hover:bg-raised',
  buy: 'bg-buy text-[#07170f] hover:brightness-110',
  sell: 'bg-sell text-[#210806] hover:brightness-110',
  danger: 'border border-sell/50 text-sell hover:bg-sell/10',
}

export function Spinner() {
  return <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
}

export function Button({ variant = 'primary', loading = false, disabled, className = '', children, ...props }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${btn[variant]} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  )
}

const control = 'w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink transition hover:border-muted/60 focus:border-accent focus:outline-none aria-[invalid=true]:border-sell'

export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} {...props} className={`${control} ${className}`} />
})

export const Select = forwardRef(function Select({ className = '', children, ...props }, ref) {
  return <select ref={ref} {...props} className={`${control} ${className}`}>{children}</select>
})

export const Textarea = forwardRef(function Textarea({ className = '', ...props }, ref) {
  return <textarea ref={ref} {...props} className={`${control} resize-none ${className}`} />
})

export function Field({ label, error, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-sell">{error}</span>}
    </label>
  )
}

export function Counter({ value, max }) {
  const left = max - value.length
  return <span className={`text-xs ${left < 20 ? 'text-sell' : 'text-muted'}`}>{value.length}/{max}</span>
}

export function ErrorNote({ error }) {
  if (!error) return null
  return <p role="alert" className="rounded-md border border-sell/40 bg-sell/10 px-3 py-2 text-sm text-sell">{error.message || String(error)}</p>
}

/* ---------- Стани сторінки ---------- */
export function Empty({ title, children, action }) {
  return (
    <div className="px-4 py-14 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-sm text-sm text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Loading({ label = 'Завантаження…' }) {
  return (
    <div className="flex items-center justify-center gap-3 px-4 py-16 text-sm text-muted">
      <Spinner /> {label}
    </div>
  )
}

export function PageTitle({ children, aside }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-xl font-medium tracking-tight sm:text-2xl">{children}</h1>
      {aside}
    </div>
  )
}

/* ---------- Статуси й мітки ---------- */
export const STATUS = {
  created: { label: 'Очікує оплати', tone: 'text-accent' },
  paid: { label: 'Оплачено', tone: 'text-accent' },
  released: { label: 'Завершена', tone: 'text-buy' },
  cancelled: { label: 'Скасована', tone: 'text-muted' },
  disputed: { label: 'Спір', tone: 'text-sell' },
}

export function StatusMark({ status }) {
  const s = STATUS[status]
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${s.tone}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {s.label}
    </span>
  )
}

const hue = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 360

export function Avatar({ name, size = 36, online }) {
  const h = hue(name)
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span
        className="inline-flex h-full w-full items-center justify-center rounded-full text-sm font-semibold"
        style={{ background: `hsl(${h} 32% 24%)`, color: `hsl(${h} 70% 82%)`, fontSize: size * 0.4 }}
        aria-hidden
      >
        {name[0]?.toUpperCase()}
      </span>
      {online != null && (
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${online ? 'bg-buy' : 'bg-muted'}`}
          title={online ? 'Онлайн' : 'Не в мережі'}
        />
      )}
    </span>
  )
}

/* ---------- Діалог підтвердження ---------- */
export function ConfirmDialog({ open, title, children, confirmLabel = 'Підтвердити', variant = 'primary', onConfirm, onCancel, loading, confirmDisabled }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); onCancel() }}
      onClick={(e) => { if (e.target === ref.current) onCancel() }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-surface p-0 text-ink backdrop:bg-black/60"
    >
      <div className="space-y-4 p-6">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="space-y-3 text-sm text-muted">{children}</div>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="ghost" onClick={onCancel} disabled={loading}>Назад</Button>
          <Button variant={variant} onClick={onConfirm} loading={loading} disabled={confirmDisabled}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  )
}

/* ---------- Форматування ---------- */
export const fmt = (n, max = 2) => new Intl.NumberFormat('uk-UA', { maximumFractionDigits: max }).format(n)
export const fmtTime = (iso) => new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
export const fmtDate = (iso) => new Date(iso).toLocaleString('uk-UA', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// Відмінювання: plural(5, ['угода', 'угоди', 'угод'])
export function plural(n, [one, few, many]) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}
