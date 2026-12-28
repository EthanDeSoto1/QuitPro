import type { BlockGuide, CutGroup, GuideStep } from '../domain/guide'
import { formatInches } from '../domain/units'
import { type Paper, PdfWriter, type SlotColors } from './PdfWriter'

const PICTURE_SIZE = 210
const MAX_FRAME_HEIGHT = 92
const FRAME_GAP = 16
const LOCATION_SIZE = 62

export async function makeBlockGuidePdf(
  name: string,
  guide: BlockGuide,
  colors: SlotColors,
  paper: Paper,
): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PdfWriter.create(`${name} cutting guide`, paper)
  drawOpening(pdf, name, guide, colors)
  drawCuts(pdf, guide)
  guide.steps.forEach((step, index) => drawStep(pdf, step, index + 1, colors))
  return pdf.finish(name)
}

function drawOpening(pdf: PdfWriter, name: string, guide: BlockGuide, colors: SlotColors): void {
  pdf.write(name, { size: 26, font: 'heading' })
  const amount = guide.quantity === 1 ? 'Makes 1 block' : `Makes ${guide.quantity} blocks`
  pdf.write(
    `${amount}. ${formatInches(guide.finishedSize)} finished, ${formatInches(guide.unfinishedSize)} before it is sewn into a quilt.`,
    { gap: 10 },
  )

  const top = pdf.y
  pdf.drawFrame(guide.picture, colors, {
    x: pdf.left,
    top,
    width: PICTURE_SIZE,
    height: PICTURE_SIZE,
  })
  const keyX = pdf.left + PICTURE_SIZE + 24
  let keyY = top - 14
  pdf.writeAt('Fabrics', keyX, keyY, 15, 'heading')
  for (const group of guide.cutGroups) {
    keyY -= 24
    pdf.drawSwatch(group.color, keyX, keyY - 4, 15)
    const label = `${group.slotId}  ${group.name}`
    const [firstLine = ''] = pdf.wrap(label, pdf.contentWidth - PICTURE_SIZE - 50, 11)
    pdf.writeAt(firstLine, keyX + 24, keyY, 11)
  }
  pdf.y = Math.min(top - PICTURE_SIZE, keyY) - 18
}

function drawCuts(pdf: PdfWriter, guide: BlockGuide): void {
  pdf.keepTogether(90)
  pdf.write('Cut', { size: 19, font: 'heading' })
  pdf.write(`${guide.totalPieces} pieces in all. Sizes include the ¼" seams.`, { gap: 6 })
  for (const group of guide.cutGroups) drawCutGroup(pdf, group)
}

export function drawCutGroup(pdf: PdfWriter, group: CutGroup): void {
  pdf.keepTogether(44)
  pdf.y -= 20
  pdf.drawSwatch(group.color, pdf.left, pdf.y - 2, 12)
  const groupTitle = group.slotId ? `${group.slotId}  ${group.name}` : group.name
  const [title = ''] = pdf.wrap(groupTitle, pdf.contentWidth - 20, 12, 'bold')
  pdf.writeAt(title, pdf.left + 20, pdf.y, 12, 'bold')
  pdf.y -= 6
  for (const row of group.rows) {
    pdf.keepTogether(20)
    pdf.y -= 17
    pdf.drawTickBox(pdf.left + 20, pdf.y - 1, 9)
    pdf.writeAt(String(row.quantity), pdf.left + 40, pdf.y, 11, 'bold')
    pdf.writeAt(row.size, pdf.left + 78, pdf.y, 11)
    if (row.note) pdf.writeAt(row.note, pdf.left + 190, pdf.y, 10)
  }
  pdf.y -= 8
}

export function drawStep(pdf: PdfWriter, step: GuideStep, number: number, colors: SlotColors): void {
  const textX = pdf.left + 26
  const textWidth = pdf.contentWidth - 26 - (step.location ? LOCATION_SIZE + 16 : 0)
  const title = { size: 13, font: 'bold', x: textX, width: textWidth, gap: 2 } as const
  const line = { size: 11, x: textX, width: textWidth, gap: 2 } as const
  const textHeight = step.lines.reduce(
    (sum, text) => sum + pdf.textHeight(text, line),
    pdf.textHeight(step.title, title),
  )
  const upperHeight = Math.max(textHeight, step.location ? LOCATION_SIZE + 6 : 0)

  const slotWidth = (pdf.contentWidth - 26 - FRAME_GAP * 2) / 3
  const frameHeight = Math.max(
    0,
    ...step.frames.map(({ width, height }) =>
      Math.min(MAX_FRAME_HEIGHT, (slotWidth * height) / width),
    ),
  )

  pdf.keepTogether(upperHeight + frameHeight + 34)
  pdf.y -= 8
  pdf.drawRule()
  pdf.y -= 4
  const top = pdf.y
  pdf.drawTickBox(pdf.left, top - 17, 12)
  pdf.write(`${number}. ${step.title}`, title)
  for (const text of step.lines) pdf.write(text, line)
  if (step.location) {
    pdf.drawFrame(step.location, colors, {
      x: pdf.left + pdf.contentWidth - LOCATION_SIZE,
      top: top - 4,
      width: LOCATION_SIZE,
      height: LOCATION_SIZE,
    })
  }

  const frameTop = top - upperHeight - 8
  step.frames.forEach((frame, index) => {
    pdf.drawFrame(frame, colors, {
      x: textX + index * (slotWidth + FRAME_GAP),
      top: frameTop,
      width: slotWidth,
      height: frameHeight,
    })
  })
  pdf.y = frameTop - frameHeight - 6
}
