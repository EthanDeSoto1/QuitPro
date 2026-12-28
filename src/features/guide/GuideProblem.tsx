import { outlinedBlockFrame } from '../../domain/diagrams'
import { type GuideResult, slotName } from '../../domain/guide'
import type { Block, SlotId } from '../../domain/types'
import { Diagram } from '../../ui/Diagram'

type GuideProblemProps = {
  problem: Exclude<GuideResult, { status: 'ready' }>
  block: Block
  colors: ReadonlyMap<SlotId, string>
}

export function GuideProblem({ problem, block, colors }: GuideProblemProps) {
  if (problem.status === 'unfinished') {
    const cells = problem.emptyCells === 1 ? '1 cell is' : `${problem.emptyCells} cells are`
    return <p>{cells} still empty. Fill every cell to get the cutting list and steps.</p>
  }

  if (problem.status === 'directionalTriangles') {
    const names = problem.slotIds.map((slotId) => slotName(block, slotId)).join(' and ')
    return (
      <p>
        Not supported yet: {names} is a directional print used in a triangle. Use another fabric
        there, or turn off “directional” for that fabric.
      </p>
    )
  }

  const involvedIds = new Set(problem.groups.flatMap((group) => group.unitIds))
  const involved = block.units.filter((unit) => involvedIds.has(unit.id))
  const hasRectangle = involved.some((unit) => unit.kind === 'rectangle')
  return (
    <div>
      <p>
        This block cannot be sewn with straight seams only. The {involved.length} outlined pieces
        lock around each other, which needs a partial seam. That is not supported yet.
      </p>
      <p className="mt-2 font-semibold">
        {hasRectangle
          ? 'Try splitting one of the outlined rectangles into two smaller pieces.'
          : 'Try splitting one of the outlined pieces into smaller ones.'}
      </p>
      <Diagram
        frame={outlinedBlockFrame(block, involved)}
        colors={colors}
        label="Pieces that need a partial seam"
        className="mt-4 w-full max-w-md"
      />
    </div>
  )
}
