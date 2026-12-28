import chunky from './letters/chunky.json'
import cursive from './letters/cursive.json'
import plain from './letters/plain.json'
import playful from './letters/playful.json'
import rounded from './letters/rounded.json'
import script from './letters/script.json'
import storybook from './letters/storybook.json'

export type LetterShape = {
  width: number
  parts: { outline: number[][]; holes: number[][][] }[]
}

export type LetterStyle = {
  name: string
  smallestHeight: number
  gap: number
  shapes: Record<string, LetterShape>
}

export const letterStyles: LetterStyle[] = [
  { name: 'Plain', smallestHeight: 3, gap: 0.06, shapes: plain },
  { name: 'Rounded', smallestHeight: 2, gap: 0.06, shapes: rounded },
  { name: 'Playful', smallestHeight: 2, gap: 0.06, shapes: playful },
  { name: 'Storybook', smallestHeight: 4, gap: 0.06, shapes: storybook },
  { name: 'Chunky', smallestHeight: 3, gap: 0.06, shapes: chunky },
  { name: 'Script', smallestHeight: 4, gap: 0.12, shapes: script },
  { name: 'Cursive', smallestHeight: 4, gap: -0.03, shapes: cursive },
]

export const plainLetters = letterStyles[0]!

export function hasLetter(letter: string): boolean {
  return letter in plainLetters.shapes || letter === ' '
}
