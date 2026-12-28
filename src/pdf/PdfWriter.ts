import {
  clip,
  type Color,
  endPath,
  PDFDocument,
  type PDFFont,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  StandardFonts,
} from 'pdf-lib'
import { isDark } from '../domain/colors'
import type { DiagramFrame } from '../domain/diagrams'
import type { SlotId } from '../domain/types'

export type Paper = 'letter' | 'a4'
export type SlotColors = ReadonlyMap<SlotId, string>
type FontName = 'body' | 'bold' | 'heading'
type TextOptions = { size?: number; font?: FontName; x?: number; width?: number; gap?: number }

const paperSizes: Record<Paper, [number, number]> = {
  letter: [612, 792],
  a4: [595.28, 841.89],
}

const MARGIN = 45
const FOOTER_SPACE = 24
const LINE_HEIGHT = 1.35
const FRACTION_SCALE = 0.7
const FRACTION_GAP = 0.08
const fractions: Record<string, [string, string]> = {
  '⅛': ['1', '8'],
  '¼': ['1', '4'],
  '⅜': ['3', '8'],
  '½': ['1', '2'],
  '⅝': ['5', '8'],
  '¾': ['3', '4'],
  '⅞': ['7', '8'],
}
const fractionPattern = /([⅛¼⅜½⅝¾⅞])/

export const ink = rgb(0.286, 0.227, 0.192)
const white = rgb(1, 1, 1)

export function toPdfColor(color: string): Color {
  const value = Number.parseInt(color.slice(1), 16)
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255)
}

function clockwise(ring: { x: number; y: number }[]) {
  const doubled = ring.reduce((sum, point, index) => {
    const next = ring[(index + 1) % ring.length]!
    return sum + point.x * next.y - next.x * point.y
  }, 0)
  return doubled >= 0 ? [...ring] : [...ring].reverse()
}

export class PdfWriter {
  readonly contentWidth: number
  readonly left = MARGIN
  readonly pageWidth: number
  y: number
  private page: PDFPage
  readonly pageHeight: number

  private constructor(
    private readonly document: PDFDocument,
    private readonly fonts: Record<FontName, PDFFont>,
    private readonly paper: Paper,
  ) {
    const [width, height] = paperSizes[paper]
    this.contentWidth = width - MARGIN * 2
    this.pageWidth = width
    this.pageHeight = height
    this.page = document.addPage([width, height])
    this.y = height - MARGIN
  }

  static async create(title: string, paper: Paper): Promise<PdfWriter> {
    const document = await PDFDocument.create()
    document.setTitle(title)
    document.setCreator('QuiltPro')
    const fonts = {
      body: await document.embedFont(StandardFonts.Helvetica),
      bold: await document.embedFont(StandardFonts.HelveticaBold),
      heading: await document.embedFont(StandardFonts.TimesRomanBold),
    }
    return new PdfWriter(document, fonts, paper)
  }

  startPage(): void {
    this.page = this.document.addPage(paperSizes[this.paper])
    this.y = this.pageHeight - MARGIN
  }

  keepTogether(height: number): void {
    if (this.y - height < MARGIN + FOOTER_SPACE) this.startPage()
  }

  private printable(text: string, font: PDFFont): string {
    const known = new Set(font.getCharacterSet())
    return Array.from(text)
      .filter((letter) => letter in fractions || known.has(letter.codePointAt(0)!))
      .join('')
  }

  textWidth(text: string, size: number, fontName: FontName = 'body'): number {
    const font = this.fonts[fontName]
    return this.printable(text, font)
      .split(fractionPattern)
      .reduce((sum, part) => {
        const fraction = fractions[part]
        if (!fraction) return sum + font.widthOfTextAtSize(part, size)
        const label = `${fraction[0]}/${fraction[1]}`
        return sum + font.widthOfTextAtSize(label, size * FRACTION_SCALE) + size * FRACTION_GAP
      }, 0)
  }

  writeAt(
    text: string,
    x: number,
    y: number,
    size: number,
    fontName: FontName = 'body',
    color: Color = ink,
  ): void {
    const font = this.fonts[fontName]
    let position = x
    const draw = (part: string, partSize: number, rise: number) => {
      this.page.drawText(part, { x: position, y: y + rise, size: partSize, font, color })
      position += font.widthOfTextAtSize(part, partSize)
    }
    for (const part of this.printable(text, font).split(fractionPattern)) {
      const fraction = fractions[part]
      if (fraction) {
        const small = size * FRACTION_SCALE
        position += size * FRACTION_GAP
        draw(fraction[0], small, size * 0.24)
        draw('/', small, size * 0.1)
        draw(fraction[1], small, 0)
      } else if (part) {
        draw(part, size, 0)
      }
    }
  }

  wrap(text: string, width: number, size: number, font: FontName = 'body'): string[] {
    const lines: string[] = []
    let line = ''
    for (const word of text.split(/\s+/)) {
      const longer = line ? `${line} ${word}` : word
      if (line && this.textWidth(longer, size, font) > width) {
        lines.push(line)
        line = word
      } else {
        line = longer
      }
    }
    return [...lines, line]
  }

  textHeight(text: string, options: TextOptions = {}): number {
    const { size = 11, font = 'body', width = this.contentWidth, gap = 0 } = options
    return this.wrap(text, width, size, font).length * size * LINE_HEIGHT + gap
  }

  write(text: string, options: TextOptions = {}): void {
    const { size = 11, font = 'body', x = this.left, width = this.contentWidth, gap = 0 } = options
    for (const line of this.wrap(text, width, size, font)) {
      this.keepTogether(size * LINE_HEIGHT)
      this.y -= size * LINE_HEIGHT
      this.writeAt(line, x, this.y + size * 0.3, size, font)
    }
    this.y -= gap
  }

  drawSwatch(color: string, x: number, y: number, size: number): void {
    this.page.drawRectangle({
      x,
      y,
      width: size,
      height: size,
      color: toPdfColor(color),
      borderColor: ink,
      borderWidth: 0.6,
    })
  }

  drawTickBox(x: number, y: number, size: number): void {
    this.page.drawRectangle({ x, y, width: size, height: size, borderColor: ink, borderWidth: 0.9 })
  }

  drawPath(
    points: { x: number; y: number }[],
    options: { thickness?: number; dash?: number[] } = {},
  ): void {
    const path = points
      .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'} ${x} ${this.pageHeight - y}`)
      .join(' ')
    this.page.drawSvgPath(path, {
      x: 0,
      y: this.pageHeight,
      borderColor: ink,
      borderWidth: options.thickness ?? 0.8,
      borderDashArray: options.dash,
    })
  }

  drawBox(x: number, y: number, width: number, height: number, isFilled = false): void {
    this.page.drawRectangle({
      x,
      y,
      width,
      height,
      borderColor: ink,
      borderWidth: 0.8,
      color: isFilled ? ink : undefined,
    })
  }

  drawInside(x: number, y: number, width: number, height: number, draw: () => void): void {
    this.page.pushOperators(pushGraphicsState(), rectangle(x, y, width, height), clip(), endPath())
    draw()
    this.page.pushOperators(popGraphicsState())
  }

  drawRule(): void {
    this.page.drawLine({
      start: { x: this.left, y: this.y },
      end: { x: this.left + this.contentWidth, y: this.y },
      thickness: 0.6,
      color: ink,
      opacity: 0.4,
    })
  }

  drawFrame(
    frame: DiagramFrame,
    colors: SlotColors,
    area: { x: number; top: number; width: number; height: number },
  ): void {
    const scale = Math.min(area.width / frame.width, area.height / frame.height)
    const originX = area.x + (area.width - frame.width * scale) / 2
    const originY = area.top - (area.height - frame.height * scale) / 2
    const place = (point: { x: number; y: number }) => ({
      x: originX + point.x * scale,
      y: originY - point.y * scale,
    })

    for (const { slotId, points, holes = [] } of frame.shapes) {
      const path = [clockwise(points), ...holes.map((hole) => clockwise(hole).reverse())]
        .map((ring) => `M ${ring.map(({ x, y }) => `${x * scale} ${y * scale}`).join(' L ')} Z`)
        .join(' ')
      this.page.drawSvgPath(path, {
        x: originX,
        y: originY,
        color: toPdfColor(colors.get(slotId) ?? '#FFFFFF'),
        borderColor: ink,
        borderWidth: 0.5,
      })
    }
    for (const { from, to, kind } of frame.lines) {
      const line = { start: place(from), end: place(to) }
      this.page.drawLine({ ...line, thickness: 2.4, color: white })
      this.page.drawLine({
        ...line,
        thickness: 1,
        color: ink,
        dashArray: kind === 'sew' ? [3, 2] : undefined,
      })
    }
    for (const { x, y, width, height } of frame.outlines) {
      const corner = place({ x, y: y + height })
      this.page.drawRectangle({
        ...corner,
        width: width * scale,
        height: height * scale,
        borderColor: ink,
        borderWidth: 2.2,
      })
    }
    for (const { text, slotId, center, size } of frame.labels) {
      const textSize = size * scale
      const { x, y } = place(center)
      const color = isDark(colors.get(slotId) ?? '#FFFFFF') ? white : ink
      const width = this.textWidth(text, textSize, 'bold')
      this.writeAt(text, x - width / 2, y - textSize * 0.36, textSize, 'bold', color)
    }
  }

  async save(): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array(await this.document.save())
  }

  async finish(footer: string): Promise<Uint8Array<ArrayBuffer>> {
    const pages = this.document.getPages()
    pages.forEach((page, index) => {
      this.page = page
      const pageText = `Page ${index + 1} of ${pages.length}`
      const width = this.textWidth(pageText, 9)
      const [footerLine = ''] = this.wrap(footer, this.contentWidth - width - 20, 9)
      this.writeAt(footerLine, this.left, MARGIN - 8, 9)
      this.writeAt(pageText, this.left + this.contentWidth - width, MARGIN - 8, 9)
    })
    return this.save()
  }
}
