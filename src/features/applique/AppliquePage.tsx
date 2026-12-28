import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { listDesigns, saveDesign } from '../../data/database'
import { copyAppliqueDesign, newAppliqueDesign } from '../../data/records'
import type { AppliqueDesign } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Page } from '../../ui/Page'
import { showToast } from '../../ui/toasts'
import { DesignPicture } from './DesignPicture'
import { useDeleteDesign } from './useDeleteDesign'

const STARTING_SIZE = { width: 10, height: 10 }

export function AppliquePage() {
  const designs = useLiveQuery(listDesigns)
  const navigate = useNavigate()
  const { askToDelete, deleteDialog } = useDeleteDesign()

  const createAndOpen = async () => {
    const design = newAppliqueDesign('New design', STARTING_SIZE)
    try {
      await saveDesign(design)
      await navigate(`/applique/${design.id}`)
    } catch {
      showToast('The design could not be saved on this device')
    }
  }

  return (
    <Page title="Appliqué">
      <Button tone="confirm" onClick={() => void createAndOpen()}>
        New design
      </Button>

      {designs?.length === 0 && (
        <p className="mt-8">
          No designs yet. Draw your own shapes, or start from hearts, leaves, stars and letters.
        </p>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {designs?.map((design) => (
          <DesignCard
            key={design.id}
            design={design}
            onDelete={() => void askToDelete(design)}
          />
        ))}
      </ul>
      {deleteDialog}
    </Page>
  )
}

function DesignCard({ design, onDelete }: { design: AppliqueDesign; onDelete: () => void }) {
  const name = design.name || 'Unnamed design'
  const count = design.pieces.length
  const saveCopy = () => {
    const copy = copyAppliqueDesign(design)
    void saveDesign(copy).then(() => showToast(`${copy.name} added`))
  }

  return (
    <li className="flex flex-col rounded-xl border border-ink/15 bg-white p-3">
      <Link to={`/applique/${design.id}`} className="block flex-1">
        <DesignPicture design={design} />
        <span className="mt-2 block font-semibold break-words">{name}</span>
        <span className="text-sm">{count === 1 ? '1 piece' : `${count} pieces`}</span>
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
