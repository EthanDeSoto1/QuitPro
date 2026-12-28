import { describe, expect, test } from 'vitest'
import {
  blockSizesForGrid,
  cellForBlockSize,
  formatDecimalInches,
  formatEighths,
  formatInches,
  formatSize,
  inches,
  readInches,
} from '../../src/domain/units'

describe('fraction labels', () => {
  test.each([
    [0, '0"'],
    [1, '⅛"'],
    [8, '1"'],
    [28, '3½"'],
    [31, '3⅞"'],
    [58, '7¼"'],
    [99, '12⅜"'],
    [101, '12⅝"'],
    [102, '12¾"'],
  ])('%i eighths prints as %s', (size, label) => {
    expect(formatInches(size)).toBe(label)
  })

  test('sizes show both sides', () => {
    expect(formatSize(inches(3.5), inches(6.5))).toBe('3½" × 6½"')
  })

  test('anything finer than an eighth is refused', () => {
    expect(() => inches(1.1)).toThrow()
    expect(() => formatEighths(2.5)).toThrow()
    expect(() => formatEighths(-1)).toThrow()
  })
})

describe('block sizes', () => {
  test('a 5×5 grid offers 10, 12½ and 15 inches but never 12', () => {
    const sizes = blockSizesForGrid(5)
    expect(sizes).toEqual(expect.arrayContaining([inches(10), inches(12.5), inches(15)]))
    expect(sizes).not.toContain(inches(12))
  })

  test('finds the cell size, or null when the size does not fit the grid', () => {
    expect(cellForBlockSize(4, inches(12))).toBe(inches(3))
    expect(cellForBlockSize(8, inches(12))).toBe(inches(1.5))
    expect(cellForBlockSize(5, inches(12))).toBeNull()
    expect(cellForBlockSize(7, inches(12))).toBeNull()
    expect(cellForBlockSize(2, inches(18))).toBeNull()
  })
})

test.each([
  ['6', 6],
  ['5.75', 5.75],
  ['5 3/4', 5.75],
  ['5¾"', 5.75],
  ['½', 0.5],
  ['15/16', 0.9375],
  ['', null],
  ['six', null],
  ['3/0', null],
  ['-2', null],
])('reads the typed size %s', (typed, size) => {
  expect(readInches(typed)).toBe(size)
})

test('a decimal size prints as a fraction when it is one', () => {
  expect(formatDecimalInches(2.5)).toBe('2½"')
  expect(formatDecimalInches(2.33)).toBe('2.33"')
})
