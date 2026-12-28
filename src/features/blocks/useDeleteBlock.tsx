import { useState } from 'react'
import { listBlockUses, setBlockDeleted } from '../../data/database'
import type { Block } from '../../domain/types'
import { DeleteUsedDialog } from '../../ui/DeleteUsedDialog'
import { showToast } from '../../ui/toasts'

export function useDeleteBlock(onDeleted?: () => void) {
  const [inUse, setInUse] = useState<{ block: Block; uses: string[] } | null>(null)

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
    const uses = await listBlockUses(block.id)
    if (uses.length > 0) setInUse({ block, uses })
    else await deleteWithUndo(block)
  }

  const deleteDialog = inUse && (
    <DeleteUsedDialog
      name={inUse.block.name || 'Unnamed block'}
      uses={inUse.uses}
      onDelete={() => void deleteWithUndo(inUse.block)}
      onClose={() => setInUse(null)}
    />
  )

  return { askToDelete, deleteDialog }
}
