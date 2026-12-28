import type { Eighths } from '../../domain/types'
import { formatInches, inches } from '../../domain/units'

export type SizeOption = { value: Eighths; label: string }

export function sizeOptions(first: number, last: number, step: number, extras: Eighths[] = []) {
  const sizes = new Set(extras)
  for (let size = inches(first); size <= inches(last); size += inches(step)) sizes.add(size)
  return [...sizes]
    .sort((a, b) => a - b)
    .map((value): SizeOption => ({ value, label: formatInches(value) }))
}
