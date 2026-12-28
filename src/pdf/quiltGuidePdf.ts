import type { QuiltGuide } from '../domain/quiltGuide'
import type { FabricNeed, QuiltPlan } from '../domain/quiltYardage'
import { drawCutGroup, drawStep } from './blockGuidePdf'
import { type Paper, PdfWriter } from './PdfWriter'

const PICTURE_SIZE = 230
const BLOCK_PICTURE_SIZE = 130

export type YardageLine = Pick<FabricNeed, 'use'> & {
  needed: string
  owned: string
  toBuy: string
}

export type QuiltPdfDetails = {
  name: string
  size: string
  plan: QuiltPlan
  guide: QuiltGuide
  yardage: YardageLine[]
  notes: string[]
  paper: Paper
}

export async function makeQuiltGuidePdf(
  details: QuiltPdfDetails,
): Promise<Uint8Array<ArrayBuffer>> {
  const { name, guide, paper } = details
  const pdf = await PdfWriter.create(`${name} guide`, paper)
  drawOpening(pdf, details)
  drawYardage(pdf, details)

  pdf.keepTogether(110)
  pdf.y -= 10
  pdf.write('Cut', { size: 19, font: 'heading' })
  pdf.write('This is for the whole quilt. Sizes include the ¼" seams.', { gap: 6 })
  for (const { key, ...group } of guide.cutGroups) {
    drawCutGroup(pdf, { ...group, slotId: '' })
  }

  for (const block of guide.blocks) drawBlock(pdf, block)

  pdf.startPage()
  pdf.write('Put the quilt together', { size: 22, font: 'heading', gap: 4 })
  guide.steps.forEach((step, index) => drawStep(pdf, step, index + 1, guide.colors))
  return pdf.finish(name)
}

function drawOpening(pdf: PdfWriter, { name, size, guide }: QuiltPdfDetails): void {
  pdf.write(name, { size: 28, font: 'heading' })
  pdf.write(`${size} finished`, { size: 12, gap: 10 })
  pdf.drawFrame(guide.picture, guide.colors, {
    x: pdf.left,
    top: pdf.y,
    width: pdf.contentWidth,
    height: PICTURE_SIZE,
  })
  pdf.y -= PICTURE_SIZE + 16
}

function drawYardage(pdf: PdfWriter, { yardage, notes }: QuiltPdfDetails): void {
  const columns = [0.52, 0.7, 0.85].map((part) => pdf.left + pdf.contentWidth * part)
  pdf.keepTogether(90)
  pdf.write('Fabric', { size: 19, font: 'heading' })
  pdf.y -= 14
  const titles = ['Needed', 'Owned', 'To buy']
  titles.forEach((title, index) => pdf.writeAt(title, columns[index]!, pdf.y, 10, 'bold'))
  for (const { use, needed, owned, toBuy } of yardage) {
    pdf.keepTogether(22)
    pdf.y -= 20
    pdf.drawSwatch(use.color, pdf.left, pdf.y - 3, 13)
    const [label = ''] = pdf.wrap(use.name, columns[0]! - pdf.left - 30, 11)
    pdf.writeAt(label, pdf.left + 22, pdf.y, 11)
    pdf.writeAt(needed, columns[0]!, pdf.y, needed.length > 9 ? 8 : 11)
    pdf.writeAt(owned, columns[1]!, pdf.y, 11)
    pdf.writeAt(toBuy, columns[2]!, pdf.y, 11, 'bold')
  }
  pdf.y -= 12
  for (const note of notes) pdf.write(note, { size: 10.5, gap: 3 })
}

function drawBlock(pdf: PdfWriter, { name, group, guide }: QuiltGuide['blocks'][number]): void {
  const { quantity, block } = group
  const colors = new Map(block.slots.map((slot) => [slot.id, slot.color]))
  pdf.startPage()
  const amount = quantity === 1 ? 'Make 1' : `Make ${quantity}`
  pdf.write(`${name}: ${amount.toLowerCase()}`, { size: 22, font: 'heading', gap: 4 })
  if (guide.status !== 'ready') {
    pdf.write('The app has no steps for this block yet. Open the block in the app to see why.')
    return
  }
  const top = pdf.y
  pdf.drawFrame(guide.picture, colors, {
    x: pdf.left,
    top,
    width: BLOCK_PICTURE_SIZE,
    height: BLOCK_PICTURE_SIZE,
  })
  const listX = pdf.left + BLOCK_PICTURE_SIZE + 20
  const listWidth = pdf.contentWidth - BLOCK_PICTURE_SIZE - 20
  pdf.y = top
  for (const { slotId, name: fabric, rows } of guide.cutGroups) {
    const cuts = rows.map((row) => `${row.quantity} at ${row.size}`).join(', ')
    pdf.write(`${slotId}  ${fabric}: ${cuts}`, { x: listX, width: listWidth, gap: 3 })
  }
  pdf.write('Use the pieces from the cutting list. Do not cut these again.', {
    size: 10,
    x: listX,
    width: listWidth,
  })
  pdf.y = Math.min(pdf.y, top - BLOCK_PICTURE_SIZE) - 8
  guide.steps.forEach((step, index) => drawStep(pdf, step, index + 1, colors))
}
