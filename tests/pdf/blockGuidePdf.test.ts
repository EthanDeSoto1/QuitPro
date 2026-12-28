import { PDFDocument } from 'pdf-lib'
import { expect, test } from 'vitest'
import { buildBlockGuide } from '../../src/domain/guide'
import type { PiecedBlock } from '../../src/domain/types'
import starterBlocks from '../../src/features/blocks/starterBlocks.json'
import { makeBlockGuidePdf } from '../../src/pdf/blockGuidePdf'
import type { Paper } from '../../src/pdf/PdfWriter'

const starters = starterBlocks as (PiecedBlock & { name: string })[]

async function makePdf(block: PiecedBlock, name: string, paper: Paper) {
  const guide = buildBlockGuide(block, 6)
  if (guide.status !== 'ready') throw new Error('The guide is not ready')
  const colors = new Map(block.slots.map((slot) => [slot.id, slot.color]))
  return PDFDocument.load(await makeBlockGuidePdf(name, guide, colors, paper))
}

test.each(starters.map((block) => ({ name: block.name, block })))(
  '$name prints on both paper sizes',
  async ({ name, block }) => {
    const letter = await makePdf(block, name, 'letter')
    expect(letter.getPage(0).getSize()).toEqual({ width: 612, height: 792 })
    expect(letter.getTitle()).toBe(`${name} cutting guide`)
    const a4 = await makePdf(block, name, 'a4')
    expect(a4.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 })
  },
)

test('names with symbols the PDF font lacks still print', async () => {
  const pdf = await makePdf(starters[0]!, 'Łódź 💙 星 ⅞ “star” '.repeat(12), 'letter')
  expect(pdf.getPageCount()).toBeGreaterThan(0)
})
