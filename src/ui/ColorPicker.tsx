import { solidColors } from './solidColors'

type ColorPickerProps = { value: string; onChange: (color: string, name: string | null) => void }

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {solidColors.map(({ name, color }) => (
        <button
          key={color}
          type="button"
          aria-label={name}
          title={name}
          aria-pressed={color === value}
          onClick={() => onChange(color, name)}
          style={{ backgroundColor: color }}
          className={`size-11 rounded-lg border border-ink/30 ${color === value ? 'ring-3 ring-ink ring-offset-2 ring-offset-linen' : ''}`}
        />
      ))}
      <label className="flex min-h-11 items-center gap-2 rounded-lg border border-ink/30 bg-white px-3 font-semibold">
        Another color
        <input
          type="color"
          value={value.toLowerCase()}
          onChange={(event) => onChange(event.target.value.toUpperCase(), null)}
          className="h-8 w-12"
        />
      </label>
    </div>
  )
}
