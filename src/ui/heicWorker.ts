import loadReader, { type HeifImage } from 'libheif-js/libheif-wasm/libheif-bundle.mjs'

export type HeicResult = {
  width: number
  height: number
  pixels: Uint8ClampedArray<ArrayBuffer>
  colorSpace: PredefinedColorSpace
} | null

const PROFILE_SEARCH_LENGTH = 1_000_000
const DISPLAY_P3 = /D\0i\0s\0p\0l\0a\0y\0 \0P\x003|colrnclx\0\x0c/

function findColorSpace(bytes: Uint8Array): PredefinedColorSpace {
  const start = new TextDecoder('latin1').decode(bytes.subarray(0, PROFILE_SEARCH_LENGTH))
  return DISPLAY_P3.test(start) ? 'display-p3' : 'srgb'
}

function readPixels(image: HeifImage, width: number, height: number) {
  const target = { data: new Uint8ClampedArray(width * height * 4), width, height }
  return new Promise<Uint8ClampedArray<ArrayBuffer> | null>((resolve) =>
    image.display(target, (result) => resolve(result && target.data)),
  )
}

async function readHeic(bytes: Uint8Array): Promise<HeicResult> {
  const reader = loadReader()
  const images = new reader.HeifDecoder().decode(bytes)
  const image = images.find((candidate) => candidate.is_primary()) ?? images[0]
  if (!image) return null
  const width = image.get_width()
  const height = image.get_height()
  const pixels = await readPixels(image, width, height)
  return pixels && { width, height, pixels, colorSpace: findColorSpace(bytes) }
}

self.onmessage = async (event: MessageEvent<ArrayBuffer>) => {
  const result = await readHeic(new Uint8Array(event.data)).catch(() => null)
  self.postMessage(result, { transfer: result ? [result.pixels.buffer] : [] })
}
