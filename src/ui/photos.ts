import { useEffect, useState } from 'react'
import { findPhoto } from '../data/database'
import { newPhoto } from '../data/records'
import type { Photo } from '../domain/types'
import { isHeic, openHeic } from './heic'

const LONGEST_SIDE = 1600
const JPEG_QUALITY = 0.85

async function openImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function photoFromCanvas(canvas: HTMLCanvasElement): Promise<Photo> {
  const { width, height } = canvas
  const jpeg = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  canvas.width = 0
  canvas.height = 0
  if (!jpeg) throw new Error('The photo could not be saved as a JPEG')
  return newPhoto({ bytes: new Uint8Array(await jpeg.arrayBuffer()), width, height })
}

async function openFile(file: Blob) {
  try {
    const image = await openImage(file)
    return { image, width: image.naturalWidth, height: image.naturalHeight }
  } catch (error) {
    if (!(await isHeic(file))) throw error
    const image = await openHeic(file)
    return { image, width: image.width, height: image.height }
  }
}

export async function photoFromFile(file: Blob): Promise<Photo> {
  const { image, width, height } = await openFile(file)
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')!
  context.fillStyle = '#FFFFFF'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return photoFromCanvas(canvas)
}

export function photoBlob(photo: Photo): Blob {
  return new Blob([photo.bytes], { type: 'image/jpeg' })
}

export function openPhoto(photo: Photo): Promise<HTMLImageElement> {
  return openImage(photoBlob(photo))
}

export type PhotoArea = { x: number; y: number; width: number; height: number }

export async function cropPhoto(
  photo: Photo,
  area: PhotoArea,
): Promise<{ photo: Photo; color: string }> {
  const image = await openPhoto(photo)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(area.width))
  canvas.height = Math.max(1, Math.round(area.height))
  const { width, height } = canvas
  canvas.getContext('2d')!.drawImage(image, area.x, area.y, width, height, 0, 0, width, height)
  const color = averageColor(canvas)
  return { photo: await photoFromCanvas(canvas), color }
}

function averageColor(source: HTMLCanvasElement): string {
  const { width, height } = source
  const pixels = source.getContext('2d')!.getImageData(0, 0, width, height).data
  const sums = [0, 0, 0]
  for (let index = 0; index < pixels.length; index += 4) {
    for (let channel = 0; channel < 3; channel++) sums[channel]! += pixels[index + channel]!
  }
  const hex = sums.map((sum) =>
    Math.round(sum / (width * height))
      .toString(16)
      .padStart(2, '0'),
  )
  return `#${hex.join('').toUpperCase()}`
}

export type LoadedPhoto = { id: string; url: string; width: number; height: number }

export function usePhoto(photoId: string | null | undefined): LoadedPhoto | null {
  const [loaded, setLoaded] = useState<LoadedPhoto | null>(null)

  useEffect(() => {
    if (!photoId) return
    let url: string | null = null
    let isCurrent = true
    findPhoto(photoId)
      .catch(() => null)
      .then((photo) => {
        if (!photo || !isCurrent) return
        url = URL.createObjectURL(photoBlob(photo))
        setLoaded({ id: photo.id, url, width: photo.width, height: photo.height })
      })
    return () => {
      isCurrent = false
      if (url) URL.revokeObjectURL(url)
      setLoaded(null)
    }
  }, [photoId])

  return loaded
}
