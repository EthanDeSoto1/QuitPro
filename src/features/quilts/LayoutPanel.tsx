import type { Library } from '../../data/database'
import { changeGridSize } from '../../domain/quiltEditing'
import { gridForPreset, MAX_BORDERS, MAX_ROWS, quiltPresets } from '../../domain/quiltLayout'
import type { Fabric, FabricId, Quilt } from '../../domain/types'
import { inches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { SelectField } from '../../ui/SelectField'
import { Stepper } from '../../ui/Stepper'
import { FabricField, pickableFabrics } from '../fabric/FabricField'
import { sizeOptions } from './sizeOptions'

type LayoutPanelProps = {
  quilt: Quilt
  library: Library
  onChange: (edit: (quilt: Quilt) => Quilt) => void
  onNeedFabric: (use: (fabricId: FabricId) => void) => void
}

const NO_SASHING = 0

export function LayoutPanel({ quilt, library, onChange, onNeedFabric }: LayoutPanelProps) {
  const { rows, cols, blockSize, sashing, borders } = quilt

  const withStartingFabric = (use: (fabricId: FabricId) => void) => {
    const first: Fabric | undefined = pickableFabrics(library.fabrics)[0]
    if (first) use(first.id)
    else onNeedFabric(use)
  }

  const changeRows = (change: number) =>
    onChange((current) => changeGridSize(current, current.rows + change, current.cols))
  const changeCols = (change: number) =>
    onChange((current) => changeGridSize(current, current.rows, current.cols + change))

  const usePreset = (preset: (typeof quiltPresets)[number]) =>
    onChange((current) => {
      const grid = gridForPreset(preset, current)
      return changeGridSize(current, grid.rows, grid.cols)
    })

  const changeSashingWidth = (width: number) => {
    if (width === NO_SASHING) {
      onChange((current) => ({ ...current, sashing: null }))
    } else if (sashing) {
      onChange((current) => ({ ...current, sashing: { ...sashing, width } }))
    } else {
      withStartingFabric((fabricId) =>
        onChange((current) => ({
          ...current,
          sashing: { width, fabricId, cornerstoneFabricId: fabricId },
        })),
      )
    }
  }

  const changeBorder = (index: number, changes: Partial<Quilt['borders'][number]>) =>
    onChange((current) => ({
      ...current,
      borders: current.borders.map((border, position) =>
        position === index ? { ...border, ...changes } : border,
      ),
    }))

  const addBorder = () =>
    withStartingFabric((fabricId) =>
      onChange((current) => ({
        ...current,
        borders: [...current.borders, { width: inches(4), fabricId }],
      })),
    )

  const removeBorder = (index: number) =>
    onChange((current) => ({
      ...current,
      borders: current.borders.filter((_, position) => position !== index),
    }))

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h2 className="text-2xl">Size</h2>
        <p className="text-sm">Each size sets the number of blocks that comes closest to it.</p>
        <div role="group" aria-label="Quilt size" className="mt-2 flex flex-wrap gap-2">
          {quiltPresets.map((preset) => (
            <Button key={preset.name} className="px-3" onClick={() => usePreset(preset)}>
              {preset.name}
            </Button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <Stepper
            label="Across"
            value={String(cols)}
            onLess={cols > 1 ? () => changeCols(-1) : null}
            onMore={cols < MAX_ROWS ? () => changeCols(1) : null}
          />
          <Stepper
            label="Down"
            value={String(rows)}
            onLess={rows > 1 ? () => changeRows(-1) : null}
            onMore={rows < MAX_ROWS ? () => changeRows(1) : null}
          />
        </div>
        <div className="mt-3">
          <SelectField
            label="Finished block size"
            value={blockSize}
            options={sizeOptions(3, 24, 0.5, [blockSize])}
            onChange={(size) => onChange((current) => ({ ...current, blockSize: size }))}
          />
        </div>
      </section>

      <section>
        <h2 className="text-2xl">Sashing</h2>
        <p className="text-sm">Strips between the blocks.</p>
        <div className="mt-2 grid gap-3">
          <SelectField
            label="Sashing width"
            value={sashing?.width ?? NO_SASHING}
            options={[
              { value: NO_SASHING, label: 'No sashing' },
              ...sizeOptions(0.5, 6, 0.25, sashing ? [sashing.width] : []),
            ]}
            onChange={changeSashingWidth}
          />
          {sashing && (
            <div className="grid grid-cols-2 gap-3">
              <FabricField
                label="Strips"
                fabricId={sashing.fabricId}
                allFabrics={library.fabrics}
                onChange={(fabricId) =>
                  onChange((current) => ({ ...current, sashing: { ...sashing, fabricId } }))
                }
              />
              <FabricField
                label="Corner squares"
                fabricId={sashing.cornerstoneFabricId}
                allFabrics={library.fabrics}
                onChange={(cornerstoneFabricId) =>
                  onChange((current) => ({
                    ...current,
                    sashing: { ...sashing, cornerstoneFabricId },
                  }))
                }
              />
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-2xl">Borders</h2>
        {borders.map((border, index) => (
          <div
            key={index}
            role="group"
            aria-label={`Border ${index + 1}`}
            className="mt-2 grid grid-cols-2 items-end gap-3 rounded-xl border border-ink/15 bg-white p-3"
          >
            <SelectField
              label={`Border ${index + 1}`}
              value={border.width}
              options={sizeOptions(0.5, 12, 0.25, [border.width])}
              onChange={(width) => changeBorder(index, { width })}
            />
            <FabricField
              label="Fabric"
              fabricId={border.fabricId}
              allFabrics={library.fabrics}
              onChange={(fabricId) => changeBorder(index, { fabricId })}
            />
            <Button
              className="col-span-2"
              aria-label={`Remove border ${index + 1}`}
              onClick={() => removeBorder(index)}
            >
              Remove
            </Button>
          </div>
        ))}
        {borders.length < MAX_BORDERS && (
          <Button className="mt-2" onClick={addBorder}>
            {borders.length === 0 ? 'Add a border' : 'Add another border outside'}
          </Button>
        )}
      </section>
    </div>
  )
}
