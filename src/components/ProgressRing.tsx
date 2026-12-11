/** A ring that fills as things go in the basket. White, for gradient backgrounds. */
export function ProgressRing({
  total,
  done,
  size = 'md',
}: {
  total: number
  done: number
  size?: 'xs' | 'sm' | 'md'
}) {
  const fraction = total === 0 ? 0 : done / total
  const r = 22
  const circumference = 2 * Math.PI * r
  const box = size === 'xs' ? 'h-8 w-8' : size === 'sm' ? 'h-11 w-11' : 'h-14 w-14'
  return (
    <svg viewBox="0 0 56 56" className={`${box} shrink-0 -rotate-90`} aria-hidden>
      <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="6" />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - fraction)}
        style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
      />
    </svg>
  )
}
