import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream } from 'pdf-lib'
import { expect, test } from 'vitest'
import { newAppliqueDesign } from '../../src/data/records'
import { makeLetters, makeShape } from '../../src/domain/appliqueShapes'
import { plainLetters } from '../../src/domain/letterStyles'
import { transformPiece } from '../../src/domain/applique'
import { scaleBy } from '../../src/domain/paths'
import {
  layOutTemplates,
  makePlacementGuide,
  makeTemplates,
  printArea,
} from '../../src/domain/templates'
import type { AppliqueDesign, AppliquePiece } from '../../src/domain/types'
import { makePlacementGuidePdf, makeTemplatesPdf } from '../../src/pdf/templatePdf'

let count = 0
const makeId = () => `piece-${(count += 1)}`
const center = { x: 5, y: 5 }
const options = {
  scale: 1,
  flipped: false,
  direction: 'mirrored' as const,
  copies: 2,
}

function designWith(pieces: AppliquePiece[]): AppliqueDesign {
  return { ...newAppliqueDesign('Test', { width: 10, height: 10 }), pieces }
}

function pageText(pdf: PDFDocument, index: number): string {
  const contents = pdf.getPage(index).node.Contents()
  const streams = contents instanceof PDFArray ? contents.asArray() : [contents]
  return streams
    .map((item) => pdf.context.lookup(item))
    .map((stream) =>
      new TextDecoder('latin1').decode(decodePDFRawStream(stream as PDFRawStream).decode()),
    )
    .join('\n')
}

function longestPathWidths(content: string): number[] {
  const starts = [...content.matchAll(/^(-?[\d.]+) (-?[\d.]+) m\n(-?[\d.]+) (-?[\d.]+) l\nS/gm)]
  return starts
    .filter((match) => Math.abs(Number(match[2]) - Number(match[4])) < 0.001)
    .map((match) => Math.abs(Number(match[3]) - Number(match[1])))
}

const print = (correction: number) => ({
  title: 'Test ⅛ ❤',
  paper: 'letter' as const,
  correction,
  slotNames: new Map([['A', 'Red']]),
})

test.each([
  [1, 432],
  [1.05, 453.6],
])('the 6 inch line on every page is exact at correction %s', async (correction, expected) => {
  const heart = makeShape('heart', center, 'A', makeId)
  const design = designWith([
    transformPiece(heart, scaleBy(6)),
    makeShape('leaf', center, 'A', makeId),
  ])
  const { templates } = makeTemplates(design, options)
  const pages = layOutTemplates(templates, printArea('letter', correction))
  const bytes = await makeTemplatesPdf(templates, 'mirrored', print(correction))
  const pdf = await PDFDocument.load(bytes)
  expect(pages.length).toBeGreaterThan(2)
  expect(pdf.getPageCount()).toBe(pages.length)
  for (let index = 0; index < pages.length; index++) {
    const widths = longestPathWidths(pageText(pdf, index))
    expect(widths.some((width) => Math.abs(width - expected) < 0.001)).toBe(true)
  }
})

test('the placement guide keeps letters readable and lists every piece', async () => {
  const letters = makeLetters('LL', plainLetters, 2, center, 'A', makeId)
  const design = designWith(letters)
  const guide = makePlacementGuide(design, options)
  expect(guide.pieces.map(({ label }) => label)).toEqual(['1a', '1b'])
  const flat = makePlacementGuide(design, { ...options, direction: 'notMirrored' })
  expect(guide).toEqual(flat)
  const pdf = await PDFDocument.load(await makePlacementGuidePdf(guide, print(1)))
  expect(pdf.getPageCount()).toBe(2)
})

test('a printer correction leaves less room on each page', () => {
  expect(printArea('letter', 1)).toEqual({ width: 7.5, height: 8.5 })
  expect(printArea('letter', 1.1).width).toBeLessThan(7.5)
  expect(printArea('letter', 0.9).width).toBeGreaterThan(7.5)
})
