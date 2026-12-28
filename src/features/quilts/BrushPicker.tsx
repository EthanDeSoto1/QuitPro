import { memo, useState } from 'react'
import type { Designs } from '../../domain/applique'
import type { QuiltBrush } from '../../domain/quiltEditing'
import type { Block, Eighths, Fabric } from '../../domain/types'
import { formatInches } from '../../domain/units'
import { BlockPicture } from '../blocks/BlockPicture'
import { withFabricColors } from '../blocks/blockSlots'
import { FabricPicker } from '../fabric/FabricPicker'
import { FabricSwatch } from '../fabric/FabricSwatch'
import { blockSizeOf } from './resizeBlocks'

type BrushPickerProps = {
  blocks: Block[]
  fabrics: Fabric[]
  designs: Designs
  blockSize: Eighths
  chosen: QuiltBrush | null
  onChoose: (brush: QuiltBrush) => void
  onDragStart?: (brush: QuiltBrush) => void
}

const tileLook =
  'flex w-full flex-col rounded-xl border bg-white p-1.5 text-left text-sm font-semibold'

function lookOf(isChosen: boolean): string {
  return `${tileLook} ${isChosen ? 'border-rose bg-[#f6e3e0] ring-2 ring-rose' : 'border-ink/30'}`
}

export const BrushPicker = memo(function BrushPicker(props: BrushPickerProps) {
  const { blocks, fabrics, designs, blockSize, chosen, onChoose, onDragStart } = props
  const [isPickingFabric, setIsPickingFabric] = useState(false)
  const chosenFabric =
    chosen?.kind === 'plain' ? fabrics.find((fabric) => fabric.id === chosen.fabricId) : undefined

  return (
    <div role="group" aria-label="Blocks to place" className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
      {blocks.map((block) => {
        const brush: QuiltBrush = { kind: 'block', blockId: block.id }
        const isChosen = chosen?.kind === 'block' && chosen.blockId === block.id
        const size = blockSizeOf(block)
        return (
          <button
            key={block.id}
            type="button"
            draggable={onDragStart !== undefined}
            aria-pressed={isChosen}
            className={lookOf(isChosen)}
            onClick={() => onChoose(brush)}
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', block.name)
              onDragStart?.(brush)
            }}
          >
            <BlockPicture block={withFabricColors(block, fabrics)} designs={designs} />
            <span className="mt-1 line-clamp-2 break-words">{block.name || 'Unnamed block'}</span>
            {size !== blockSize && <span className="font-normal">{formatInches(size)}</span>}
          </button>
        )
      })}
      <button
        type="button"
        aria-pressed={chosen?.kind === 'plain'}
        className={lookOf(chosen?.kind === 'plain')}
        onClick={() => setIsPickingFabric(true)}
      >
        <FabricSwatch
          color={chosenFabric?.color}
          fabricId={chosenFabric?.id}
          className="aspect-square w-full"
        />
        <span className="mt-1 line-clamp-2 break-words">
          {chosenFabric ? `Plain ${chosenFabric.name}` : 'Plain fabric'}
        </span>
      </button>

      {isPickingFabric && (
        <FabricPicker
          title="Plain fabric square"
          fabrics={fabrics}
          chosenId={chosenFabric?.id}
          onPick={(fabricId) => {
            onChoose({ kind: 'plain', fabricId })
            setIsPickingFabric(false)
          }}
          onClose={() => setIsPickingFabric(false)}
        />
      )}
    </div>
  )
})
