type SelectFieldProps<T extends number | string> = {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

export function SelectField<T extends number | string>(props: SelectFieldProps<T>) {
  const { label, value, options, onChange } = props
  const choose = (chosen: string) => {
    const option = options.find((candidate) => String(candidate.value) === chosen)
    if (option) onChange(option.value)
  }
  return (
    <label className="block font-semibold">
      {label}
      <select
        value={value}
        onChange={(event) => choose(event.target.value)}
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
