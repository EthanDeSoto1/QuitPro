import { blockSizesForGrid, formatInches, MAX_GRID, MIN_GRID } from '../../domain/units'
import { SelectField } from '../../ui/SelectField'

type SizeFieldsProps = {
  gridSize: number
  cell: number
  onChange: (gridSize: number, cell: number) => void
}

const gridOptions = Array.from({ length: MAX_GRID - MIN_GRID + 1 }, (_, index) => {
  const size = MIN_GRID + index
  return { value: size, label: `${size} × ${size}` }
})

export function SizeFields({ gridSize, cell, onChange }: SizeFieldsProps) {
  const sizeOptions = blockSizesForGrid(gridSize).map((size) => ({
    value: size / gridSize,
    label: `${formatInches(size)} (cells ${formatInches(size / gridSize)})`,
  }))

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        label="Grid"
        value={gridSize}
        options={gridOptions}
        onChange={(newGrid) => onChange(newGrid, cell)}
      />
      <SelectField
        label="Finished size"
        value={cell}
        options={sizeOptions}
        onChange={(newCell) => onChange(gridSize, newCell)}
      />
    </div>
  )
}
