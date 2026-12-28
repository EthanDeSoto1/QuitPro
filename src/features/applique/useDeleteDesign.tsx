import { useState } from 'react'
import { listDesignUses, setDesignDeleted } from '../../data/database'
import type { AppliqueDesign } from '../../domain/types'
import { DeleteUsedDialog } from '../../ui/DeleteUsedDialog'
import { showToast } from '../../ui/toasts'

export function useDeleteDesign(onDeleted?: () => void) {
  const [inUse, setInUse] = useState<{ design: AppliqueDesign; uses: string[] } | null>(null)

  const deleteNow = async (design: AppliqueDesign) => {
    await setDesignDeleted(design.id, true)
    setInUse(null)
    showToast(`${design.name || 'Design'} deleted`, {
      label: 'Undo',
      run: () => void setDesignDeleted(design.id, false),
    })
    onDeleted?.()
  }

  const askToDelete = async (design: AppliqueDesign) => {
    const uses = await listDesignUses(design.id)
    if (uses.length > 0) setInUse({ design, uses })
    else await deleteNow(design)
  }

  const deleteDialog = inUse && (
    <DeleteUsedDialog
      name={inUse.design.name || 'Unnamed design'}
      uses={inUse.uses}
      onDelete={() => void deleteNow(inUse.design)}
      onClose={() => setInUse(null)}
    />
  )

  return { askToDelete, deleteDialog }
}
