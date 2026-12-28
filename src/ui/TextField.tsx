import type { InputHTMLAttributes } from 'react'

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string }

export function TextField({ label, className = '', ...rest }: TextFieldProps) {
  return (
    <label className={`block font-semibold ${className}`}>
      {label}
      <input
        autoComplete="off"
        className="mt-1 block min-h-11 w-full rounded-xl border border-ink/30 bg-white px-3 text-lg font-normal"
        {...rest}
      />
    </label>
  )
}
