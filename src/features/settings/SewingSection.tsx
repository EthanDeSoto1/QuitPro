import { useLiveQuery } from 'dexie-react-hooks'
import { changeSettings, readSettings } from '../../data/database'
import type { Settings } from '../../domain/types'
import { formatInches, inches } from '../../domain/units'
import { SelectField } from '../../ui/SelectField'

const widthOptions = Array.from({ length: 11 }, (_, index) => inches(36 + index)).map((value) => ({
  value,
  label: formatInches(value),
}))
const extraOptions = [0, 5, 10, 15, 20, 25].map((value) => ({ value, label: `${value}%` }))
const bindingOptions = [2, 2.25, 2.5, 2.75, 3].map((width) => ({
  value: inches(width),
  label: formatInches(inches(width)),
}))
const paperOptions: { value: Settings['paper']; label: string }[] = [
  { value: 'letter', label: 'US Letter' },
  { value: 'a4', label: 'A4' },
]

export function SewingSection() {
  const settings = useLiveQuery(readSettings)
  if (!settings) return null
  const save = (changes: Partial<Settings>) => void changeSettings(changes)

  return (
    <section className="mt-5 rounded-xl border border-ink/15 bg-white p-5">
      <h2 className="text-2xl">Yardage and printing</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Usable fabric width"
          value={settings.usableWidth}
          options={widthOptions}
          onChange={(usableWidth) => save({ usableWidth })}
        />
        <SelectField
          label="Extra fabric for the pieces"
          value={settings.extraPercent}
          options={extraOptions}
          onChange={(extraPercent) => save({ extraPercent })}
        />
        <SelectField
          label="Width of binding strips"
          value={settings.bindingStrip}
          options={bindingOptions}
          onChange={(bindingStrip) => save({ bindingStrip })}
        />
        <SelectField
          label="Paper"
          value={settings.paper}
          options={paperOptions}
          onChange={(paper) => save({ paper })}
        />
      </div>
    </section>
  )
}
