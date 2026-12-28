import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { listBlocks, readLibrary, saveBlock } from '../../data/database'
import { copyBlock } from '../../data/records'
import type { Designs } from '../../domain/applique'
import { countEmptyCells } from '../../domain/editing'
import type { Block } from '../../domain/types'
import { formatInches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { Page } from '../../ui/Page'
import { showToast } from '../../ui/toasts'
import { pickableFabrics } from '../fabric/FabricField'
import { BlockPicture } from './BlockPicture'
import { withFabricColors } from './blockSlots'
import { NewBlockDialog } from './NewBlockDialog'
import { StarterDialog } from './StarterDialog'
import { useDeleteBlock } from './useDeleteBlock'

export function BlocksPage() {
  const [openDialog, setOpenDialog] = useState<'new' | 'starters' | null>(null)
  const blocks = useLiveQuery(listBlocks)
  const library = useLiveQuery(readLibrary)
  const navigate = useNavigate()
  const { askToDelete, deleteDialog } = useDeleteBlock()

  const createAndOpen = async (block: Block) => {
    try {
      await saveBlock(block)
      await navigate(`/blocks/${block.id}`)
    } catch {
      showToast('The block could not be saved on this device')
    }
  }

  return (
    <Page title="Blocks">
      <div className="flex flex-wrap gap-3">
        <Button tone="confirm" onClick={() => setOpenDialog('new')}>
          New block
        </Button>
        <Button onClick={() => setOpenDialog('starters')}>Starter blocks</Button>
      </div>

      {blocks?.length === 0 && (
        <p className="mt-8">
          No blocks yet. Start with an empty grid, or open a copy of a starter block.
        </p>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {library && blocks?.map((block) => (
          <BlockCard
            key={block.id}
            block={withFabricColors(block, pickableFabrics(library.fabrics))}
            designs={library.designs}
            onDelete={() => void askToDelete(block)}
          />
        ))}
      </ul>

      {openDialog === 'new' && (
        <NewBlockDialog onClose={() => setOpenDialog(null)} onCreate={createAndOpen} />
      )}
      {openDialog === 'starters' && (
        <StarterDialog onClose={() => setOpenDialog(null)} onCreate={createAndOpen} />
      )}
      {deleteDialog}
    </Page>
  )
}

type BlockCardProps = { block: Block; designs: Designs; onDelete: () => void }

function BlockCard({ block, designs, onDelete }: BlockCardProps) {
  const name = block.name || 'Unnamed block'
  const isUnfinished = countEmptyCells(block) > 0
  const saveCopy = () => {
    const copy = copyBlock(block)
    void saveBlock(copy).then(() => showToast(`${copy.name} added`))
  }

  return (
    <li className="flex flex-col rounded-xl border border-ink/15 bg-white p-3">
      <Link to={`/blocks/${block.id}`} className="block flex-1">
        <BlockPicture block={block} designs={designs} />
        <span className="mt-2 block font-semibold break-words">{name}</span>
        <span className="text-sm">
          {formatInches(block.gridSize * block.cell)}
          {isUnfinished && ' · not finished'}
        </span>
      </Link>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button className="flex-1 px-2" aria-label={`Copy ${name}`} onClick={saveCopy}>
          Copy
        </Button>
        <Button
          className="flex-1 px-2"
          tone="danger"
          aria-label={`Delete ${name}`}
          onClick={onDelete}
        >
          Delete
        </Button>
      </div>
    </li>
  )
}
