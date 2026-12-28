import type { HeicResult } from './heicWorker'

const HEIC_KINDS = /^(heic|heix|heim|heis|hevc|hevx|mif1|msf1)/

export async function isHeic(file: Blob): Promise<boolean> {
  const start = new TextDecoder('latin1').decode(await file.slice(4, 12).arrayBuffer())
  return start.startsWith('ftyp') && HEIC_KINDS.test(start.slice(4))
}

export async function openHeic(file: Blob): Promise<HTMLCanvasElement> {
  const bytes = await file.arrayBuffer()
  const worker = new Worker(new URL('./heicWorker.ts', import.meta.url), { type: 'module' })
  try {
    const picture = await new Promise<HeicResult>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<HeicResult>) => resolve(event.data)
      worker.onerror = () => reject(new Error('The HEIC reader stopped'))
      worker.postMessage(bytes, [bytes])
    })
    if (!picture) throw new Error('The HEIC photo could not be read')

    const { width, height, pixels, colorSpace } = picture
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')!
    context.putImageData(new ImageData(pixels, width, height, { colorSpace }), 0, 0)
    return canvas
  } finally {
    worker.terminate()
  }
}
