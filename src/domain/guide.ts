import { type AssemblyPlan, planAssembly, type UnitStep } from './assembly'
import { type Cut, type CutUse, needsForBlock, planCutting } from './cutting'
import type { Designs } from './applique'
import {
  appliqueFrame,
  appliqueShapes,
  type DiagramFrame,
  type DiagramShape,
  finishedUnitFrame,
  fourGeeseFrames,
  halfSquareFrames,
  joinFrames,
  labeledBlockFrame,
  outlinedBlockFrame,
  quarterSquareFrames,
  singleGooseFrames,
  threeTriangleFrames,
} from './diagrams'
import { countEmptyCells } from './editing'
import type { AppliquePlacement, Block, Eighths, PiecedBlock, SlotId, Unit } from './types'
import { formatInches, formatSize, unfinished } from './units'

export type CutRow = { id: string; quantity: number; size: string; note: string | null }
export type CutGroup = { slotId: SlotId; name: string; color: string; rows: CutRow[] }

export type GuideStep = {
  id: string
  title: string
  lines: string[]
  frames: DiagramFrame[]
  location: DiagramFrame | null
}

export type BlockGuide = {
  status: 'ready'
  quantity: number
  finishedSize: Eighths
  unfinishedSize: Eighths
  picture: DiagramFrame
  cutGroups: CutGroup[]
  totalPieces: number
  steps: GuideStep[]
}

export type GuideResult =
  | BlockGuide
  | { status: 'unfinished'; emptyCells: number }
  | { status: 'directionalTriangles'; slotIds: SlotId[] }
  | Extract<AssemblyPlan, { status: 'partialSeam' }>

export const cutNotes: Record<CutUse, string | null> = {
  wholePiece: null,
  halfSquareTrianglePairs: 'Keep whole for half-square triangles',
  cutOnceDiagonally: 'Then cut corner to corner once',
  cutTwiceDiagonally: 'Then cut corner to corner both ways',
  fourGeeseCenter: 'Keep whole for flying geese, four at a time',
  fourGeeseCorners: 'Keep whole for flying geese, four at a time',
  singleGooseCenter: 'For flying geese, one at a time',
  singleGooseCorners: 'Keep whole for flying geese, one at a time',
}

export function slotName(block: PiecedBlock, slotId: SlotId): string {
  const label = block.slots.find((slot) => slot.id === slotId)?.label.trim()
  return label ? label : `Fabric ${slotId}`
}

function groupCuts(block: PiecedBlock, cuts: Cut[]): CutGroup[] {
  return block.slots.flatMap((slot) => {
    const rows = cuts
      .filter((cut) => cut.fabricId === slot.id)
      .map((cut) => ({
        id: `${cut.fabricId}-${cut.width}-${cut.height}-${cut.use}`,
        quantity: cut.quantity,
        size: formatSize(cut.width, cut.height),
        note: cutNotes[cut.use],
      }))
    if (rows.length === 0) return []
    return [{ slotId: slot.id, name: slotName(block, slot.id), color: slot.color, rows }]
  })
}

type Method = { lines: string[]; frames: DiagramFrame[] }

function halfSquareMethod(block: PiecedBlock, step: UnitStep, unit: Unit): Method {
  const [first, second] = unit.slots.map((slotId) => slotName(block, slotId)) as [string, string]
  const isSameFabric = unit.slots[0] === unit.slots[1]
  const squares = isSameFabric
    ? `two ${first} squares`
    : `one ${first} square and one ${second} square`
  const lines = [
    `Put ${squares} right sides together.`,
    'Draw a line from corner to corner. Sew ¼" from the line on both sides.',
    `Cut on the line and open the two units. ${
      step.pressToward ? 'Press toward the darker fabric.' : 'Press the seam to one side.'
    }`,
  ]
  if (step.quantity % 2 === 1) lines.push('You will have one spare unit.')
  return { lines, frames: halfSquareFrames(unit, block.cell) }
}

function quarterSquareMethod(block: PiecedBlock, unit: Unit): Method {
  const [top, right, bottom, left] = unit.slots.map((slotId) => slotName(block, slotId))
  return {
    lines: [
      `Lay out four triangles with their long edges outside: ${top} on top, ${right} on the right, ${bottom} at the bottom and ${left} on the left.`,
      'Sew the top and right triangles together along their short edge. Do the same with the bottom and left. Press the two seams opposite ways.',
      'Join the two halves along the long edge. Match the seams in the middle.',
    ],
    frames: quarterSquareFrames(unit, block.cell),
  }
}

function threeTriangleMethod(block: PiecedBlock, unit: Unit): Method {
  const [top, large, left] = unit.slots.map((slotId) => slotName(block, slotId))
  return {
    lines: [
      `Lay out two small triangles, ${top} on top and ${left} on the left, beside the large ${large} triangle.`,
      'Sew the two small triangles together along their short edge. Press the seam to one side.',
      'Sew that pair to the large triangle along the long edge. Press toward the large triangle.',
    ],
    frames: threeTriangleFrames(unit, block.cell),
  }
}

function fourGeeseMethod(block: PiecedBlock, unit: Unit): Method {
  const corner = slotName(block, unit.slots[0]!)
  const goose = slotName(block, unit.slots[2]!)
  return {
    lines: [
      `Put two small ${corner} squares on opposite corners of the large ${goose} square, right sides together. They overlap a little in the middle.`,
      'Draw a line through both small squares, corner to corner. Sew ¼" from the line on both sides. Cut on the line and press the small triangles out.',
      `On each half, put another small ${corner} square on the empty corner. Draw a line from that corner to the middle, sew ¼" on both sides, cut on the line and press out.`,
    ],
    frames: fourGeeseFrames(unit, block.cell),
  }
}

function singleGooseMethod(block: PiecedBlock, unit: Unit): Method {
  const [left, right, goose] = unit.slots.map((slotId) => slotName(block, slotId))
  return {
    lines: [
      `Put a ${left} square on the left end of the ${goose} rectangle, right sides together. Sew across the square from its bottom left corner to its top right corner.`,
      'Trim ¼" outside the seam and press the corner out.',
      `Do the same with a ${right} square on the right end, sewing from its top left corner to its bottom right corner. The two seams cross ¼" below the top edge.`,
    ],
    frames: singleGooseFrames(unit, block.cell),
  }
}

function measureLine(step: UnitStep, quantity: number): string {
  const { width, height } = step
  const size = width === height ? `${formatInches(width)} square` : formatSize(width, height)
  return quantity === 1 ? `It should measure ${size}.` : `Each should measure ${size}.`
}

function unitGuideSteps(block: PiecedBlock, step: UnitStep): GuideStep[] {
  const unit = block.units.find((candidate) => candidate.id === step.unitIds[0])!
  const id = `units-${step.unitIds[0]}`
  const location = outlinedBlockFrame(
    block,
    block.units.filter((candidate) => step.unitIds.includes(candidate.id)),
  )
  const finish = (title: string, { lines, frames }: Method, suffix = ''): GuideStep => ({
    id: `${id}${suffix}`,
    title,
    lines: [...lines, measureLine(step, step.quantity)],
    frames,
    location,
  })
  const title = step.text.slice(0, step.text.indexOf('.'))

  switch (step.unitKind) {
    case 'hst':
      return [finish(title, halfSquareMethod(block, step, unit))]
    case 'qst':
      return [finish(title, quarterSquareMethod(block, unit))]
    case 'threeTriangle':
      return [finish(title, threeTriangleMethod(block, unit))]
    case 'flyingGeese': {
      const fours = unit.slots[0] === unit.slots[1] ? Math.floor(step.quantity / 4) * 4 : 0
      const singles = step.quantity - fours
      const steps: GuideStep[] = []
      if (fours > 0) {
        const fourTitle = `Make ${fours} flying geese, four at a time`
        steps.push(finish(fourTitle, fourGeeseMethod(block, unit), '-fours'))
      }
      if (singles > 0) {
        const name = singles === 1 ? 'flying goose' : 'flying geese'
        const singleTitle = `Make ${singles} ${name}, one at a time`
        steps.push(finish(singleTitle, singleGooseMethod(block, unit), '-singles'))
      }
      return steps
    }
    case 'square':
    case 'rectangle':
      return [finish(title, { lines: [], frames: [finishedUnitFrame(unit, block.cell)] })]
  }
}

function splitSentences(text: string): { title: string; lines: string[] } {
  const [title = '', ...lines] = text.split(/(?<=\.) (?=[A-Z])/)
  return { title: title.replace(/\.$/, ''), lines }
}

function appliqueStep(
  block: PiecedBlock,
  placements: AppliquePlacement[],
  designs: Designs,
  shapes: DiagramShape[],
): GuideStep {
  const names = [...new Set(placements.map(({ designId }) => designs.get(designId)!.name))]
  return {
    id: 'applique',
    title: 'Add the appliqué',
    lines: [
      `Print the templates and the placement guide for ${names.join(', ')}. This cutting list does not include the appliqué pieces.`,
      'Cut on the drawn line. Lay the pieces in place from the bottom layer to the top, then stitch around each edge by machine.',
    ],
    frames: [appliqueFrame(block, shapes)],
    location: null,
  }
}

export function buildBlockGuide(
  block: PiecedBlock & Partial<Pick<Block, 'applique'>>,
  quantity: number,
  directionalSlots: ReadonlySet<SlotId> = new Set(),
  designs: Designs = new Map(),
): GuideResult {
  const emptyCells = countEmptyCells(block)
  if (emptyCells > 0) return { status: 'unfinished', emptyCells }

  const assembly = planAssembly(block, quantity)
  if (assembly.status === 'partialSeam') return assembly

  const cutting = planCutting(needsForBlock(block, quantity), directionalSlots)
  if (cutting.status === 'notSupported') {
    return { status: 'directionalTriangles', slotIds: cutting.fabricIds }
  }

  const steps = assembly.steps.flatMap((step, index): GuideStep[] => {
    if (step.type === 'makeUnits') return unitGuideSteps(block, step)
    const id = `${step.type}-${index}`
    const text = splitSentences(step.text)
    if (step.type === 'check') {
      return [{ id, ...text, frames: [outlinedBlockFrame(block, [])], location: null }]
    }
    const isWholeBlock = step.press === 'eitherWay'
    const location = isWholeBlock ? null : outlinedBlockFrame(block, step.regions)
    return [{ id, ...text, frames: joinFrames(block, step), location }]
  })

  const placements = (block.applique ?? []).filter(({ designId }) => designs.has(designId))
  const applique = appliqueShapes(placements, designs, block.slots[0]!.id)
  if (applique.length > 0) steps.push(appliqueStep(block, placements, designs, applique))

  const picture = labeledBlockFrame(block)
  const finishedSize = block.gridSize * block.cell
  return {
    status: 'ready',
    quantity,
    finishedSize,
    unfinishedSize: unfinished(finishedSize),
    picture: { ...picture, shapes: [...picture.shapes, ...applique] },
    cutGroups: groupCuts(block, cutting.cuts),
    totalPieces: cutting.cuts.reduce((sum, cut) => sum + cut.quantity, 0),
    steps,
  }
}
