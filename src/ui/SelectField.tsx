type SelectFieldProps = {
  label: string
  value: number
  options: { value: number; label: string }[]
  onChange: (value: number) => void
}

export function SelectField({ label, value, options, onChange }: SelectFieldProps) {
  return (
    <label className="block font-semibold">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 block min-h-11 w-full rounded-xl border border-ink/30 bg-white px-3 text-lg font-normal"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
