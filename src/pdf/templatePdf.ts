import type { Point } from '../domain/pieces'
import {
  crossesFor,
  LABEL_HEIGHT,
  LABEL_WIDTH,
  layOutTemplates,
  type OutlineRun,
  type PlacementGuide,
  PRINT_MARGIN,
  printArea,
  RULER_LENGTH,
  type Size,
  type Template,
  type Tile,
  tilesFor,
} from '../domain/templates'
import type { PrintDirection, SlotId } from '../domain/types'
import { type Paper, PdfWriter } from './PdfWriter'

const POINTS_PER_INCH = 72
const MARGIN = PRINT_MARGIN * POINTS_PER_INCH
const CROSS = 0.12
const ROOM_FOR_ARROW = 0.3
const SMALLEST_NUMBER = 4
const LARGEST_NUMBER = 16

type TemplatePrint = {
  title: string
  paper: Paper
  correction: number
  slotNames: ReadonlyMap<SlotId, string>
}

type Place = (point: Point) => Point

class TemplateSheet {
  readonly area: Size
  readonly unit: number
  private hasPage = false

  constructor(
    private readonly writer: PdfWriter,
    private readonly print: TemplatePrint,
  ) {
    this.area = printArea(print.paper, print.correction)
    this.unit = POINTS_PER_INCH * print.correction
  }

  startPage(details: string, tile: Tile | null = null): void {
    if (this.hasPage) this.writer.startPage()
    this.hasPage = true
    this.drawStrip(details, tile)
  }

  placeFrom(x: number, y: number): Place {
    return (point) => ({
      x: MARGIN + (point.x + x) * this.unit,
      y: this.writer.pageHeight - MARGIN - (point.y + y) * this.unit,
    })
  }

  private drawStrip(details: string, tile: Tile | null): void {
    const { writer, unit, print } = this
    const ruler = MARGIN + unit * 0.08
    const end = MARGIN + RULER_LENGTH * unit
    writer.drawPath([
      { x: MARGIN, y: ruler },
      { x: end, y: ruler },
    ])
    for (let inch = 0; inch <= RULER_LENGTH; inch++) {
      const x = MARGIN + inch * unit
      writer.drawPath([
        { x, y: MARGIN },
        { x, y: MARGIN + unit * 0.16 },
      ])
    }
    writer.writeAt('6 inches', end + 6, ruler - 3, 9, 'bold')

    const squareY = MARGIN + unit * 0.26
    writer.drawBox(MARGIN, squareY, unit, unit)
    writer.writeAt('1 inch', MARGIN + unit / 2 - 14, squareY + unit / 2 - 3, 9)

    const mapWidth = tile ? unit * 1.1 : 0
    const textX = MARGIN + unit + 12
    const textWidth = writer.pageWidth - MARGIN - textX - mapWidth - (tile ? 12 : 0)
    const [title = ''] = writer.wrap(print.title, textWidth, 13, 'heading')
    let y = squareY + unit - 12
    writer.writeAt(title, textX, y, 13, 'heading')
    const lines = [
      ...writer.wrap(details, textWidth, 9.5, 'bold').slice(0, 2),
      ...writer.wrap(
        'Print at 100% or Actual Size. Measure the 6 inch line before you cut.',
        textWidth,
        9,
      ),
    ]
    for (const line of lines) {
      y -= 13
      writer.writeAt(line, textX, y, 9.5, lines.indexOf(line) === 0 ? 'bold' : 'body')
    }
    if (tile) this.drawMap(tile, writer.pageWidth - MARGIN - mapWidth, squareY, mapWidth, unit)
  }

  private drawMap(tile: Tile, x: number, y: number, width: number, height: number): void {
    const cell = Math.min(width / tile.cols, height / tile.rows, 24)
    for (let row = 0; row < tile.rows; row++) {
      for (let col = 0; col < tile.cols; col++) {
        const isThis = row === tile.row && col === tile.col
        const left = x + width - (tile.cols - col) * cell
        this.writer.drawBox(left, y + height - (row + 1) * cell, cell, cell, isThis)
      }
    }
  }

  drawTile(tile: Tile, draw: (place: Place) => void): void {
    const { area, unit, writer } = this
    const place = this.placeFrom(-tile.x, -tile.y)
    writer.drawInside(
      MARGIN,
      writer.pageHeight - MARGIN - area.height * unit,
      area.width * unit,
      area.height * unit,
      () => draw(place),
    )
    for (const { x, y } of crossesFor(tile, area)) {
      const across = [place({ x: x - CROSS, y }), place({ x: x + CROSS, y })]
      const down = [place({ x, y: y - CROSS }), place({ x, y: y + CROSS })]
      writer.drawPath(across, { thickness: 0.6 })
      writer.drawPath(down, { thickness: 0.6 })
    }
  }

  drawRuns(runs: OutlineRun[], place: Place): void {
    for (const { points, isCovered } of runs) {
      this.writer.drawPath(points.map(place), { dash: isCovered ? [4, 3] : undefined })
    }
  }

  drawArrow({ x, y }: Point, length: number): void {
    const head = Math.min(4, length / 4)
    const top = y + length / 2
    const bottom = y - length / 2
    const { writer } = this
    writer.drawPath([{ x, y: bottom }, { x, y: top }], { thickness: 0.7 })
    for (const [tip, step] of [
      [top, -head],
      [bottom, head],
    ] as const) {
      writer.drawPath(
        [
          { x: x - head * 0.7, y: tip + step },
          { x, y: tip },
          { x: x + head * 0.7, y: tip + step },
        ],
        { thickness: 0.7 },
      )
    }
  }

  drawMark(text: string, center: Point, room: number, hasArrow: boolean): void {
    const { writer, unit } = this
    const size = Math.min(LARGEST_NUMBER, Math.max(SMALLEST_NUMBER, room * unit * 0.9))
    const width = writer.textWidth(text, size, 'bold')
    writer.writeAt(text, center.x - width / 2, center.y - size * 0.36, size, 'bold')
    if (hasArrow && room >= ROOM_FOR_ARROW) {
      const x = center.x + width / 2 + 5
      this.drawArrow({ x, y: center.y }, Math.min(unit * 0.8, room * unit * 1.3))
    }
  }

  fabricLine({ slotId, quantity }: Template): string {
    return `${this.print.slotNames.get(slotId) ?? slotId}, cut ${quantity}`
  }

  shorten(text: string, width: number, size: number): string {
    if (this.writer.textWidth(text, size) <= width) return text
    const letters = Array.from(text)
    while (letters.length > 1 && this.writer.textWidth(`${letters.join('')}...`, size) > width) {
      letters.pop()
    }
    return `${letters.join('')}...`
  }
}

function drawSmallTemplate(
  writer: PdfWriter,
  sheet: TemplateSheet,
  template: Template,
  place: Place,
  room: number,
) {
  const { unit } = sheet
  sheet.drawRuns(template.runs, place)
  sheet.drawMark(String(template.number), place(template.markAt), template.markRoom, true)
  const label = place({ x: 0, y: template.size.height })
  const isArrowInside = template.markRoom >= ROOM_FOR_ARROW
  const textX = label.x + (isArrowInside ? 0 : 12)
  const width = room * unit - (textX - label.x)
  const lineHeight = (LABEL_HEIGHT * unit) / 3
  if (!isArrowInside) {
    sheet.drawArrow({ x: label.x + 4, y: label.y - lineHeight * 1.6 }, lineHeight * 1.8)
  }
  const name = `${template.number}. ${template.name}`
  writer.writeAt(sheet.shorten(name, width, 10), textX, label.y - lineHeight * 1.2, 10, 'body')
  const fabric = sheet.shorten(sheet.fabricLine(template), width, 9)
  writer.writeAt(fabric, textX, label.y - lineHeight * 2.2, 9)
}

function tileText(tile: Tile): string {
  return `Row ${tile.row + 1}, page ${tile.col + 1} of ${tile.cols}`
}

export async function makeTemplatesPdf(
  templates: Template[],
  direction: PrintDirection,
  print: TemplatePrint,
): Promise<Uint8Array<ArrayBuffer>> {
  const writer = await PdfWriter.create(`${print.title} templates`, print.paper)
  const sheet = new TemplateSheet(writer, print)
  const directionText = direction === 'mirrored' ? 'Mirrored templates' : 'Templates, not mirrored'
  const pages = layOutTemplates(templates, sheet.area)

  pages.forEach((page, index) => {
    const count = `Page ${index + 1} of ${pages.length}`
    if (page.kind === 'pieces') {
      sheet.startPage(`${directionText}. ${count}`)
      for (const { template, x, y } of page.items) {
        const room = Math.max(template.size.width, LABEL_WIDTH)
        drawSmallTemplate(writer, sheet, template, sheet.placeFrom(x, y), room)
      }
      return
    }
    const { template, tile } = page
    const name = `Piece ${template.number}, ${template.name}, ${sheet.fabricLine(template)}`
    sheet.startPage(`${name}. ${directionText}. ${tileText(tile)}. ${count}`, tile)
    sheet.drawTile(tile, (place) => {
      sheet.drawRuns(template.runs, place)
      sheet.drawMark(String(template.number), place(template.markAt), template.markRoom, true)
    })
  })
  return writer.save()
}

export async function makePlacementGuidePdf(
  guide: PlacementGuide,
  print: TemplatePrint,
): Promise<Uint8Array<ArrayBuffer>> {
  const writer = await PdfWriter.create(`${print.title} placement guide`, print.paper)
  const sheet = new TemplateSheet(writer, print)
  const { size, center } = guide
  const tiles = tilesFor(size, sheet.area)

  for (const tile of tiles) {
    const isSplit = tiles.length > 1
    const where = isSplit ? ` ${tileText(tile)}.` : ''
    sheet.startPage(
      `Placement guide, not mirrored.${where} Match the long dashed lines to the center of the background.`,
      isSplit ? tile : null,
    )
    sheet.drawTile(tile, (place) => {
      const lines = [
        [{ x: center.x, y: 0 }, { x: center.x, y: size.height }],
        [{ x: 0, y: center.y }, { x: size.width, y: center.y }],
      ]
      for (const line of lines) {
        writer.drawPath(line.map(place), { thickness: 0.5, dash: [14, 5] })
      }
      for (const piece of guide.pieces) {
        sheet.drawRuns(piece.runs, place)
        sheet.drawMark(piece.label, place(piece.markAt), piece.markRoom, false)
      }
    })
  }

  writer.startPage()
  writer.write(print.title, { size: 26, font: 'heading', gap: 6 })
  writer.write('Stitching order', { size: 18, font: 'heading', gap: 4 })
  writer.write(
    'Lay the placement guide under the background fabric and line the pieces up with it. Stitch the pieces in this order, from the bottom layer to the top. Dashed edges sit under another piece.',
    { gap: 10 },
  )
  guide.pieces.forEach((piece, index) => {
    const fabric = print.slotNames.get(piece.slotId) ?? piece.slotId
    writer.write(`${index + 1}.  Piece ${piece.label}, ${piece.name}, ${fabric}`, { size: 12 })
  })
  return writer.save()
}
