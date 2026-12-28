import { newBlock } from '../../data/records'
import type { Block, PiecedBlock } from '../../domain/types'
import { formatInches } from '../../domain/units'
import { Dialog } from '../../ui/Dialog'
import { BlockPicture } from './BlockPicture'
import starterBlocks from './starterBlocks.json'

type StarterDialogProps = { onClose: () => void; onCreate: (block: Block) => void }

const starters = starterBlocks as (PiecedBlock & { key: string; name: string })[]

export function StarterDialog({ onClose, onCreate }: StarterDialogProps) {
  return (
    <Dialog title="Starter blocks" onClose={onClose}>
      <p className="text-lg">Pick one to open your own copy. The original stays here.</p>
      <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {starters.map((starter) => (
          <li key={starter.key}>
            <button
              type="button"
              onClick={() => onCreate(newBlock(starter.name, starter))}
              className="w-full rounded-xl border border-ink/15 bg-white p-3 text-left"
            >
              <BlockPicture block={starter} />
              <span className="mt-2 block font-semibold">{starter.name}</span>
              <span className="text-sm">{formatInches(starter.gridSize * starter.cell)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
