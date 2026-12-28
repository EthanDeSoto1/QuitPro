import type { ButtonHTMLAttributes } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'plain' | 'confirm' }

const tones = {
  plain: 'border-ink/30 bg-white text-ink',
  confirm: 'border-sage bg-sage text-white',
}

export function Button({ tone = 'plain', className = '', ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-11 min-w-11 rounded-xl border px-4 py-1.5 text-xl font-bold ${tones[tone]} ${className}`}
      {...rest}
    />
  )
}
