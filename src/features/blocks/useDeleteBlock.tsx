import { useState } from 'react'
import { listQuiltsWithBlock, setBlockDeleted } from '../../data/database'
import type { Block, Quilt } from '../../domain/types'
import { showToast } from '../../ui/toasts'
import { DeleteUsedDialog } from '../quilts/DeleteUsedDialog'

export function useDeleteBlock(onDeleted?: () => void) {
  const [inUse, setInUse] = useState<{ block: Block; quilts: Quilt[] } | null>(null)

  const deleteWithUndo = async (block: Block) => {
    await setBlockDeleted(block.id, true)
    setInUse(null)
    showToast(`${block.name || 'Block'} deleted`, {
      label: 'Undo',
      run: () => void setBlockDeleted(block.id, false),
    })
    onDeleted?.()
  }

  const askToDelete = async (block: Block) => {
    const quilts = await listQuiltsWithBlock(block.id)
    if (quilts.length > 0) setInUse({ block, quilts })
    else await deleteWithUndo(block)
  }

  const deleteDialog = inUse && (
    <DeleteUsedDialog
      name={inUse.block.name || 'Unnamed block'}
      quilts={inUse.quilts}
      onDelete={() => void deleteWithUndo(inUse.block)}
      onClose={() => setInUse(null)}
    />
  )

  return { askToDelete, deleteDialog }
}
