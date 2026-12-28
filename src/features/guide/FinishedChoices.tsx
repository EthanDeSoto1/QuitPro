import { useNavigate } from 'react-router'
import { Button } from '../../ui/Button'

type FinishedChoicesProps = { blockId: string; onSewAgain: () => void }

export function FinishedChoices({ blockId, onSewAgain }: FinishedChoicesProps) {
  const navigate = useNavigate()
  return (
    <div className="mt-5 flex flex-wrap justify-center gap-3">
      <Button tone="confirm" onClick={() => navigate('/blocks')}>
        Back to my blocks
      </Button>
      <Button onClick={() => navigate(`/blocks/${blockId}`)}>Open this design</Button>
      <Button onClick={() => navigate('/quilts')}>Go to my quilts</Button>
      <Button onClick={onSewAgain}>Sew it again</Button>
    </div>
  )
}
