import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { findColorSpace } from '../../src/ui/heicColors'

const bytes = (text: string) => new Uint8Array(Buffer.from(text, 'latin1'))

test('finds iPhone colors however the photo names them', () => {
  const wide = [...'Display P3'].map((letter) => `\0${letter}`).join('')
  expect(findColorSpace(bytes('colrprof...desc....Display P3\0'))).toBe('display-p3')
  expect(findColorSpace(bytes(`colrprof...mluc....${wide}`))).toBe('display-p3')
  expect(findColorSpace(readFileSync('tests/e2e/fixtures/stripes.heic'))).toBe('display-p3')
  expect(findColorSpace(bytes('colrprof...desc....sRGB\0'))).toBe('srgb')
  expect(findColorSpace(bytes('colrnclx\0\x01\0\x0d'))).toBe('srgb')
})
