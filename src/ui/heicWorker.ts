import loadReader, { type HeifImage } from 'libheif-js/libheif-wasm/libheif-bundle.mjs'
import { findColorSpace } from './heicColors'

export type HeicResult = {
  width: number
  height: number
  pixels: Uint8ClampedArray<ArrayBuffer>
  colorSpace: PredefinedColorSpace
} | null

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
