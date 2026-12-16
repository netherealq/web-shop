export function LogoMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-accent-ink)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 12h15m-4-4 4 4-4 4" />
        <path d="M24 21H9m4-4-4 4 4 4" />
      </g>
    </svg>
  )
}

export default function Logo({ size = 28 }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="font-display text-[17px] font-medium tracking-tight">Причал</span>
    </span>
  )
}
