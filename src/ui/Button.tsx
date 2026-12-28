import type { ButtonHTMLAttributes } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'plain' | 'confirm' | 'danger'
  isSelected?: boolean
}

const tones = {
  plain: 'border-ink/30 bg-white text-base font-semibold text-ink',
  confirm: 'border-sage-deep bg-sage-deep text-xl font-bold text-white',
  danger: 'border-rose bg-white text-base font-semibold text-rose-deep',
}

const selectedLook = 'border-rose bg-[#f6e3e0] text-base font-semibold text-ink ring-2 ring-rose'

export function Button({ tone = 'plain', isSelected, className = '', ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border px-4 py-1.5 select-none disabled:opacity-40 ${isSelected ? selectedLook : tones[tone]} ${className}`}
      {...rest}
    />
  )
}
