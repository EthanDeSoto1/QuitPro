import type { Designs } from './applique'
import type { Cut } from './cutting'
import { appliqueShapes, type DiagramFrame, type DiagramShape } from './diagrams'
import { buildBlockGuide, cutNotes, type CutRow, type GuideResult, type GuideStep } from './guide'
import { patchesForBlock, type Point } from './pieces'
import { placementUses, slotUse } from './quiltEditing'
import { borderRects, cellRect, centerRect, type Rect, sashingRects } from './quiltLayout'
import type { BlockGroup, QuiltPlan, YardageLibrary } from './quiltYardage'
import type { Quilt } from './types'
import { formatDecimalInches, formatInches, formatSize, unfinished } from './units'

export type QuiltCutGroup = { key: string; name: string; color: string; rows: CutRow[] }
export type QuiltBlockGuide = { group: BlockGroup; name: string; guide: GuideResult }

export type QuiltGuide = {
  picture: DiagramFrame
  colors: ReadonlyMap<string, string>
  cutGroups: QuiltCutGroup[]
  blocks: QuiltBlockGuide[]
  steps: GuideStep[]
}

type PlacedShapes = { row: number; col: number; shapes: DiagramShape[] }

const PART_GAP = 0.12
const ROWS_IN_PICTURE = 3
const COLS_IN_PICTURE = 6
const PAPER = 'paper'
const SEAM = 0.25

export function buildQuiltGuide(
  quilt: Quilt,
  library: YardageLibrary,
  plan: QuiltPlan,
): QuiltGuide {
  const colors = new Map([...plan.uses.values()].map(({ key, color }) => [key, color]))
  colors.set(PAPER, '#FFFFFF')
  const parts = quiltParts(quilt, library)
  const applique = quiltApplique(quilt, library)
  const borderShapes = borderRects(quilt).map((rect) => rectShape(rect, rect.fabricId))
  const shapes = [...borderShapes, ...parts.flatMap((part) => part.shapes), ...applique]
  return {
    picture: { ...plan.size, shapes, lines: [], labels: [], outlines: [] },
    colors,
    cutGroups: groupCuts(plan),
    blocks: guidesForBlocks(plan, library),
    steps: assemblySteps(quilt, library.designs, plan, parts, applique),
  }
}

function rectShape({ x, y, width, height }: Rect, slotId: string): DiagramShape {
  return {
    slotId,
    points: [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ],
  }
}

function moveShape(shape: DiagramShape, move: (point: Point) => Point): DiagramShape {
  return { ...shape, points: shape.points.map(move), holes: shape.holes?.map((hole) => hole.map(move)) }
}

function quiltParts(quilt: Quilt, { blocks, fabrics, designs }: YardageLibrary): PlacedShapes[] {
  const cells = quilt.cells.map((cell): PlacedShapes => {
    const rect = cellRect(quilt, cell)
    const block = blocks.get(cell.blockId ?? '')
    const place = { row: cell.row, col: cell.col }
    if (!block) {
      return { ...place, shapes: [rectShape(rect, cell.plainFabricId ?? PAPER)] }
    }
    const half = rect.width / 2
    const angle = (cell.rotation * Math.PI) / 180
    const [sin, cos] = [Math.round(Math.sin(angle)), Math.round(Math.cos(angle))]
    const scale = rect.width / (block.gridSize * block.cell)
    const turn = ({ x, y }: Point): Point => ({
      x: rect.x + half + (x * scale - half) * cos - (y * scale - half) * sin,
      y: rect.y + half + (x * scale - half) * sin + (y * scale - half) * cos,
    })
    const shapes = [
      ...patchesForBlock(block),
      ...appliqueShapes(block.applique, designs, block.slots[0]!.id),
    ]
    return {
      ...place,
      shapes: shapes.map(({ slotId, ...shape }) =>
        moveShape({ ...shape, slotId: slotUse(cell, block, slotId, fabrics).key }, turn),
      ),
    }
  })

  const center = centerRect(quilt)
  const step = quilt.blockSize + (quilt.sashing?.width ?? 0)
  const strips = sashingRects(quilt).map((rect): PlacedShapes => {
    const isBetween = (start: number) => start % step === quilt.blockSize
    const row = Math.floor((rect.y - center.y) / step)
    const col = Math.floor((rect.x - center.x) / step)
    return {
      row: row + (isBetween(rect.y - center.y) ? 0.5 : 0),
      col: col + (isBetween(rect.x - center.x) ? 0.5 : 0),
      shapes: [rectShape(rect, rect.fabricId)],
    }
  })
  return [...cells, ...strips]
}

function quiltApplique(quilt: Quilt, { fabrics, designs }: YardageLibrary): DiagramShape[] {
  return quilt.applique.flatMap((placement) => {
    const keys = placementUses(placement, fabrics, designs).map(({ slotId, use }) => [
      slotId,
      use.key,
    ])
    const keyed = { ...placement, slotFabrics: Object.fromEntries(keys) }
    return appliqueShapes([keyed], designs, PAPER)
  })
}

function frameOf(shapes: DiagramShape[]): DiagramFrame {
  const points = shapes.flatMap((shape) => shape.points)
  const left = Math.min(...points.map(({ x }) => x))
  const top = Math.min(...points.map(({ y }) => y))
  return {
    width: Math.max(...points.map(({ x }) => x)) - left,
    height: Math.max(...points.map(({ y }) => y)) - top,
    shapes: shapes.map((shape) => moveShape(shape, ({ x, y }) => ({ x: x - left, y: y - top }))),
    lines: [],
    labels: [],
    outlines: [],
  }
}

function spread(parts: PlacedShapes[], across: number, down: number): DiagramFrame {
  return frameOf(
    parts.flatMap(({ row, col, shapes }) =>
      shapes.map((shape) =>
        moveShape(shape, ({ x, y }) => ({ x: x + col * across, y: y + row * down })),
      ),
    ),
  )
}

function cutRow(cut: Cut, prefix: string, note: string | null): CutRow {
  return {
    id: [prefix, cut.fabricId, cut.width, cut.height, cut.use].join('-'),
    quantity: cut.quantity,
    size: formatSize(cut.width, cut.height),
    note,
  }
}

function stripRow(id: string, quantity: number, width: number, note: string): CutRow {
  return { id, quantity, size: `${formatInches(width)} × fabric width`, note }
}

function groupCuts(plan: QuiltPlan): QuiltCutGroup[] {
  const { pieceCuts, sashingCuts, appliqueCuts, borders, binding, backing } = plan
  return [...plan.uses.values()].flatMap(({ key, name, color }) => {
    const isOwn = (cut: Cut) => cut.fabricId === key
    const shapeCount = appliqueCuts.filter(isOwn).reduce((sum, cut) => sum + cut.quantity, 0)
    const rows: CutRow[] = [
      ...borders.flatMap((border, index) =>
        border.key === key
          ? [
              stripRow(
                `border-${index}`,
                border.strips,
                border.stripWidth,
                `Border ${index + 1}. Do not cut to length yet`,
              ),
            ]
          : [],
      ),
      ...pieceCuts.filter(isOwn).map((cut) => cutRow(cut, 'piece', cutNotes[cut.use])),
      ...sashingCuts.filter(isOwn).map((cut) => cutRow(cut, 'sashing', 'Between the blocks')),
    ]
    if (shapeCount > 0) {
      rows.push({
        id: 'applique',
        quantity: shapeCount,
        size: 'Appliqué shapes',
        note: 'Cut with the printed templates',
      })
    }
    if (binding.key === key) {
      rows.push(stripRow('binding', binding.strips, binding.stripWidth, 'Binding'))
    }
    if (backing.key === key) {
      rows.push({
        id: 'backing',
        quantity: backing.panels,
        size: `${formatInches(backing.panelLength)} × fabric width`,
        note: 'Backing',
      })
    }
    return rows.length > 0 ? [{ key, name, color, rows }] : []
  })
}

function guidesForBlocks(plan: QuiltPlan, library: YardageLibrary): QuiltBlockGuide[] {
  return plan.blockGroups.map((group) => {
    const directional = group.block.slots
      .filter(({ defaultFabricId }) => library.fabrics.get(defaultFabricId ?? '')?.directional)
      .map(({ id }) => id)
    return {
      group,
      name: group.block.name || 'Unnamed block',
      guide: buildBlockGuide(group.block, group.quantity, new Set(directional), library.designs),
    }
  })
}

function assemblySteps(
  quilt: Quilt,
  designs: Designs,
  plan: QuiltPlan,
  parts: PlacedShapes[],
  applique: DiagramShape[],
): GuideStep[] {
  const { rows, cols, blockSize, sashing } = quilt
  const { size, borders, binding, backing, batting } = plan
  const gap = blockSize * PART_GAP
  const center = centerRect(quilt)
  const blockCut = unfinished(blockSize)
  const rowWidth = unfinished(center.width)
  const steps: GuideStep[] = []
  const add = (id: string, title: string, lines: string[], frames: DiagramFrame[] = []) =>
    steps.push({ id, title, lines, frames, location: null })

  add('layout', 'Lay out the blocks', [
    'Put the blocks on the floor or a wall in the order of the picture. Check the turns and the colors before you sew.',
    `Each block should measure ${formatInches(blockCut)} square.`,
  ])

  const firstRow = parts.filter(({ row, col }) => row === 0 && col < COLS_IN_PICTURE)
  if (cols > 1) {
    const measure = `${rows === 1 ? 'It' : 'Each row'} should measure ${formatSize(rowWidth, blockCut)}.`
    const title = rows === 1 ? 'Sew the blocks into a row' : `Sew the blocks into ${rows} rows`
    add(
      'rows',
      title,
      sashing
        ? [
            `Sew a ${formatSize(unfinished(sashing.width), blockCut)} strip between the blocks in each row. Press toward the strips.`,
            measure,
          ]
        : [
            'Sew the blocks in each row side by side. Press the seams in odd rows left and in even rows right, so they lock together.',
            measure,
          ],
      [spread(firstRow, gap, 0), spread(firstRow, 0, 0)],
    )
  }

  const topRows = parts.filter(
    ({ row, col }) => row < ROWS_IN_PICTURE && row <= rows - 1 && col < COLS_IN_PICTURE,
  )
  if (rows > 1) {
    if (sashing && cols > 1) {
      const count = rows - 1
      add(
        'sashingRows',
        count === 1 ? 'Make 1 row of strips' : `Make ${count} rows of strips`,
        [
          `Sew ${cols} strips of ${formatSize(blockCut, unfinished(sashing.width))} together with a ${formatInches(unfinished(sashing.width))} square between them. Press toward the strips.`,
          `${count === 1 ? 'It' : 'Each'} should measure ${formatSize(rowWidth, unfinished(sashing.width))}.`,
        ],
        [spread(parts.filter(({ row, col }) => row === 0.5 && col < COLS_IN_PICTURE), gap, 0)],
      )
    }
    add(
      'joinRows',
      'Join the rows',
      [
        sashing
          ? 'Sew the block rows together with a row of strips between them. Match the seams and press toward the strips.'
          : 'Sew the rows together from top to bottom. Match the seams and press them all one way.',
        `The middle of the quilt should measure ${formatSize(rowWidth, unfinished(center.height))}.`,
      ],
      [spread(topRows, 0, gap)],
    )
  }

  borders.forEach((border, index) => {
    const before = borderFrame(quilt, index)
    const name = borders.length === 1 ? 'the border' : `border ${index + 1}`
    const joining =
      border.strips > 1
        ? [`Sew the ${border.strips} strips end to end with straight seams to make one long strip.`]
        : []
    add(
      `border-${index}`,
      `Add ${name}`,
      [
        ...joining,
        `Cut two pieces ${formatInches(border.sideLength)} long. Sew them to the left and right sides and press toward the border.`,
        `Cut two pieces ${formatInches(border.topAndBottomLength)} long. Sew them to the top and bottom and press toward the border.`,
        `The quilt should now measure ${formatSize(unfinished(border.sizeAfter.width), unfinished(border.sizeAfter.height))}.`,
      ],
      [before],
    )
  })

  if (quilt.applique.some(({ designId }) => designs.has(designId))) {
    add(
      'applique',
      'Add the appliqué to the quilt',
      [
        'Print the templates and the placement guide for each design. Cut on the drawn line.',
        ...quilt.applique.flatMap((placement) => {
          const design = designs.get(placement.designId)
          if (!design) return []
          const { x, y } = placement
          const turned = placement.rotation === 0 ? '' : `, turned ${placement.rotation}° right`
          const mirrored = placement.flipped ? ', mirrored' : ''
          const name = design.name || 'Unnamed design'
          return [
            `${name}, ${formatDecimalInches(design.width * placement.scale)} wide${mirrored}${turned}: put its center ${nearestEighth(x + SEAM)} from the left edge and ${nearestEighth(y + SEAM)} from the top edge.`,
          ]
        }),
        'Stitch the pieces from the bottom layer to the top.',
      ],
      [appliqueFrame(quilt, applique)],
    )
  }

  const panelLine =
    backing.panels === 1
      ? 'One length is wide enough, so there is nothing to join.'
      : `Trim off the selvages. Sew the ${backing.panels} lengths together along their long sides with ½" seams, and press the seams open.`
  add('backing', 'Make the backing', [
    panelLine,
    `It should be at least ${formatSize(backing.width, backing.height)}.`,
  ])
  add('layers', 'Layer and quilt', [
    `Lay the backing right side down, then batting of at least ${formatSize(batting.width, batting.height)}, then the quilt top right side up. Smooth out each layer.`,
    'Pin or baste the layers together. Quilt from the middle outward.',
    'Trim the batting and backing even with the quilt top.',
  ])
  add('binding', 'Bind the edges', [
    `Sew the ${binding.strips} binding strips end to end with diagonal seams. Press the long strip in half along its length, right side out.`,
    'Line up its raw edges with the edge of the quilt front and sew it on with a ¼" seam, folding a neat corner at each corner.',
    'Fold the binding over to the back and stitch it down.',
    `The finished quilt is about ${formatSize(size.width, size.height)}. Quilting and washing can make it a little smaller.`,
  ])
  return steps
}

function nearestEighth(length: number): string {
  return formatDecimalInches(Math.max(0, Math.round(length * 8)) / 8)
}

function borderFrame(quilt: Quilt, index: number): DiagramFrame {
  const shown = { ...quilt, borders: quilt.borders.slice(0, index + 1) }
  const inside = centerRect({ ...quilt, borders: quilt.borders.slice(0, index) })
  const own = borderRects(shown).slice(-4)
  const { width } = quilt.borders[index]!
  const gap = Math.max(width, quilt.blockSize) * PART_GAP * 2
  const center = centerRect(shown)
  const middle = rectShape(
    {
      x: center.x - inside.x,
      y: center.y - inside.y,
      width: inside.width + inside.x * 2,
      height: inside.height + inside.y * 2,
    },
    PAPER,
  )
  const shifts = [
    { x: -gap, y: 0 },
    { x: gap, y: 0 },
    { x: 0, y: -gap },
    { x: 0, y: gap },
  ]
  return frameOf([
    middle,
    ...own.map((rect, side) =>
      moveShape(rectShape(rect, rect.fabricId), ({ x, y }) => ({
        x: x + shifts[side]!.x,
        y: y + shifts[side]!.y,
      })),
    ),
  ])
}

function appliqueFrame(quilt: Quilt, applique: DiagramShape[]): DiagramFrame {
  const center = centerRect(quilt)
  const whole = {
    x: 0,
    y: 0,
    width: center.width + center.x * 2,
    height: center.height + center.y * 2,
  }
  return {
    width: whole.width,
    height: whole.height,
    shapes: [
      rectShape(whole, PAPER),
      ...quilt.cells.map((cell) => rectShape(cellRect(quilt, cell), PAPER)),
      ...applique,
    ],
    lines: [],
    labels: [],
    outlines: [],
  }
}
