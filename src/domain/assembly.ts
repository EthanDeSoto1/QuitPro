import type { Eighths, PiecedBlock, SlotId, Unit, UnitKind } from './types'
import { patchesForUnit, requireFinishedBlock, rotateUnit } from './pieces'
import { formatInches, formatSize, unfinished } from './units'

export type Region = { row: number; col: number; rowSpan: number; colSpan: number }
export type JoinDirection = 'sideBySide' | 'stacked'
export type PressDirection = 'left' | 'right' | 'up' | 'down' | 'eitherWay'

export type Section =
  | { type: 'unit'; region: Region; unit: Unit }
  | { type: 'join'; region: Region; direction: JoinDirection; parts: Section[] }

export type BlockSplit =
  | { status: 'ready'; section: Section }
  | { status: 'partialSeam'; groups: { region: Region; unitIds: string[] }[] }

export type UnitStep = {
  type: 'makeUnits'
  unitKind: UnitKind
  unitIds: string[]
  quantity: number
  width: Eighths
  height: Eighths
  pressToward: SlotId | null
  text: string
}

export type JoinStep = {
  type: 'join'
  direction: JoinDirection
  regions: Region[]
  parts: Region[]
  quantity: number
  width: Eighths
  height: Eighths
  press: PressDirection
  text: string
}

export type CheckStep = { type: 'check'; width: Eighths; height: Eighths; text: string }
export type AssemblyStep = UnitStep | JoinStep | CheckStep

export type AssemblyPlan =
  | { status: 'ready'; steps: AssemblyStep[] }
  | Extract<BlockSplit, { status: 'partialSeam' }>

const unitNames: Record<UnitKind, [string, string]> = {
  square: ['square', 'squares'],
  rectangle: ['rectangle', 'rectangles'],
  hst: ['half-square triangle', 'half-square triangles'],
  qst: ['quarter-square triangle', 'quarter-square triangles'],
  threeTriangle: ['three-triangle unit', 'three-triangle units'],
  flyingGeese: ['flying goose', 'flying geese'],
}

const sewnKinds: UnitKind[] = ['hst', 'qst', 'threeTriangle', 'flyingGeese']

function findCuts(
  units: Unit[],
  start: number,
  end: number,
  edges: (unit: Unit) => [number, number],
): number[] {
  const lines: number[] = []
  for (let line = start + 1; line < end; line++) {
    const isCrossed = units.some((unit) => {
      const [first, last] = edges(unit)
      return first < line && line < last
    })
    if (!isCrossed) lines.push(line)
  }
  return lines
}

function toRanges(start: number, lines: number[], end: number): [number, number][] {
  const edges = [start, ...lines, end]
  return edges.slice(1).map((edge, index) => [edges[index]!, edge])
}

function rowEdges(unit: Unit): [number, number] {
  return [unit.row, unit.row + unit.rowSpan]
}

function colEdges(unit: Unit): [number, number] {
  return [unit.col, unit.col + unit.colSpan]
}

function splitRegion(units: Unit[], region: Region): BlockSplit {
  const onlyUnit = units.length === 1 ? units[0] : undefined
  if (onlyUnit) return { status: 'ready', section: { type: 'unit', region, unit: onlyUnit } }

  const { row, col, rowSpan, colSpan } = region
  const rowLines = findCuts(units, row, row + rowSpan, rowEdges)
  const colLines = findCuts(units, col, col + colSpan, colEdges)

  if (rowLines.length === 0 && colLines.length === 0) {
    return {
      status: 'partialSeam',
      groups: [{ region, unitIds: units.map((unit) => unit.id) }],
    }
  }

  const direction: JoinDirection = rowLines.length > 0 ? 'stacked' : 'sideBySide'
  const partRegions: Region[] =
    direction === 'stacked'
      ? toRanges(row, rowLines, row + rowSpan).map(([start, end]) => ({
          row: start,
          col,
          rowSpan: end - start,
          colSpan,
        }))
      : toRanges(col, colLines, col + colSpan).map(([start, end]) => ({
          row,
          col: start,
          rowSpan,
          colSpan: end - start,
        }))

  const splits = partRegions.map((part) => splitRegion(unitsInside(units, part), part))
  const groups = splits.flatMap((split) => (split.status === 'partialSeam' ? split.groups : []))
  if (groups.length > 0) return { status: 'partialSeam', groups }

  const parts = splits.flatMap((split) => (split.status === 'ready' ? [split.section] : []))
  return { status: 'ready', section: { type: 'join', region, direction, parts } }
}

function unitsInside(units: Unit[], region: Region): Unit[] {
  return units.filter(
    (unit) =>
      unit.row >= region.row &&
      unit.col >= region.col &&
      unit.row < region.row + region.rowSpan &&
      unit.col < region.col + region.colSpan,
  )
}

export function splitBlock(block: PiecedBlock): BlockSplit {
  requireFinishedBlock(block)
  const { gridSize } = block
  return splitRegion(block.units, { row: 0, col: 0, rowSpan: gridSize, colSpan: gridSize })
}

function pictureOf(units: Unit[], origin: { row: number; col: number }): string {
  const patches = units.flatMap((unit) => {
    const moved = { ...unit, row: unit.row - origin.row, col: unit.col - origin.col }
    return patchesForUnit(moved, 2).map((patch) => {
      const corners = patch.points.map((point) => `${point.x},${point.y}`).sort()
      return `${unit.kind} ${patch.slotId} ${corners.join(' ')}`
    })
  })
  return patches.sort().join('|')
}

function pictureAtAnyRotation(unit: Unit): string {
  const pictures: string[] = []
  let turned = unit
  for (let turns = 0; turns < 4; turns++) {
    pictures.push(pictureOf([turned], turned))
    turned = rotateUnit(turned, 0)
  }
  return pictures.sort()[0]!
}

function brightness(color: string): number {
  const value = Number.parseInt(color.slice(1), 16)
  const red = (value >> 16) & 255
  const green = (value >> 8) & 255
  const blue = value & 255
  return red * 299 + green * 587 + blue * 114
}

function darkerSlot(block: PiecedBlock, unit: Unit): SlotId | null {
  const [first, second] = unit.slots.map((slotId) => {
    const slot = block.slots.find((candidate) => candidate.id === slotId)!
    return { slotId, brightness: brightness(slot.color) }
  })
  if (!first || !second || first.brightness === second.brightness) return null
  return first.brightness < second.brightness ? first.slotId : second.slotId
}

function describeSize(width: Eighths, height: Eighths): string {
  if (width === height) return `${formatInches(width)} square`
  return formatSize(Math.min(width, height), Math.max(width, height))
}

function unitSteps(block: PiecedBlock, blockQuantity: number): UnitStep[] {
  return sewnKinds.flatMap((kind) => {
    const groups = new Map<string, Unit[]>()
    for (const unit of block.units.filter((candidate) => candidate.kind === kind)) {
      const picture = pictureAtAnyRotation(unit)
      groups.set(picture, [...(groups.get(picture) ?? []), unit])
    }
    return [...groups.values()].map((units) => makeUnitStep(block, units, blockQuantity))
  })
}

function makeUnitStep(block: PiecedBlock, units: Unit[], blockQuantity: number): UnitStep {
  const unit = units[0]!
  const quantity = units.length * blockQuantity
  const spans = [unit.colSpan, unit.rowSpan].sort((a, b) => a - b) as [number, number]
  const width = unfinished(spans[0] * block.cell)
  const height = unfinished(spans[1] * block.cell)
  const [singular, plural] = unitNames[unit.kind]
  const size = describeSize(width, height)
  const pressToward = unit.kind === 'hst' ? darkerSlot(block, unit) : null
  const pressText = unit.kind === 'hst' ? ' Press toward the darker fabric.' : ''
  const measureText =
    quantity === 1 ? `It should measure ${size}.` : `Each should measure ${size}.`

  return {
    type: 'makeUnits',
    unitKind: unit.kind,
    unitIds: units.map((each) => each.id),
    quantity,
    width,
    height,
    pressToward,
    text: `Make ${quantity} ${quantity === 1 ? singular : plural}.${pressToward ? pressText : ''} ${measureText}`,
  }
}

type PlannedJoin = {
  section: Extract<Section, { type: 'join' }>
  names: string[]
  regions: Region[]
  press: PressDirection
}

function pressFor(direction: JoinDirection, position: number | null): PressDirection {
  if (position === null) return 'eitherWay'
  const isOdd = position % 2 === 1
  if (direction === 'sideBySide') return isOdd ? 'left' : 'right'
  return isOdd ? 'up' : 'down'
}

function collectJoins(
  section: Section,
  name: string,
  position: number | null,
  block: PiecedBlock,
  joins: Map<string, PlannedJoin>,
): void {
  if (section.type === 'unit') return

  const partWord = section.direction === 'stacked' ? 'row' : 'column'
  section.parts.forEach((part, index) => {
    const partName = `${name ? `${name}, ` : ''}${partWord} ${index + 1}`
    collectJoins(part, partName, index + 1, block, joins)
  })

  const press = pressFor(section.direction, position)
  const { row, col, rowSpan, colSpan } = section.region
  const picture = pictureOf(unitsInside(block.units, section.region), section.region)
  const key = [press, rowSpan, colSpan, picture].join('/')
  const existing = joins.get(key)
  if (existing) {
    existing.names.push(name)
    existing.regions.push({ row, col, rowSpan, colSpan })
  } else {
    joins.set(key, { section, names: [name], regions: [section.region], press })
  }
}

function makeJoinStep(join: PlannedJoin, block: PiecedBlock, blockQuantity: number): JoinStep {
  const { section, names, regions, press } = join
  const quantity = regions.length * blockQuantity
  const width = unfinished(section.region.colSpan * block.cell)
  const height = unfinished(section.region.rowSpan * block.cell)
  const isWholeBlock = press === 'eitherWay'
  const arrangement = section.direction === 'stacked' ? 'top to bottom' : 'side by side'
  const purpose = isWholeBlock ? 'to finish the block' : `for ${names.join(' and for ')}`
  const pressText = isWholeBlock
    ? 'Press the seams to one side, or press them open.'
    : `Press the seams ${press}.`
  const makeText = quantity === 1 ? '' : ` Make ${quantity}.`
  const measureText = quantity === 1 ? 'It should measure' : 'Each should measure'

  return {
    type: 'join',
    direction: section.direction,
    regions,
    parts: section.parts.map((part) => part.region),
    quantity,
    width,
    height,
    press,
    text: `Join ${section.parts.length} parts ${arrangement} ${purpose}.${makeText} ${pressText} ${measureText} ${describeSize(width, height)}.`,
  }
}

export function planAssembly(block: PiecedBlock, blockQuantity = 1): AssemblyPlan {
  const split = splitBlock(block)
  if (split.status === 'partialSeam') return split

  const joins = new Map<string, PlannedJoin>()
  collectJoins(split.section, '', null, block, joins)
  const size = unfinished(block.gridSize * block.cell)
  const subject = blockQuantity === 1 ? 'Your block' : 'Each block'

  return {
    status: 'ready',
    steps: [
      ...unitSteps(block, blockQuantity),
      ...[...joins.values()].map((join) => makeJoinStep(join, block, blockQuantity)),
      {
        type: 'check',
        width: size,
        height: size,
        text: `${subject} should measure ${formatInches(size)} square.`,
      },
    ],
  }
}
