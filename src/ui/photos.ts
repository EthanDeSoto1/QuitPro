import { useEffect, useState } from 'react'
import { findPhoto } from '../data/database'
import { newPhoto } from '../data/records'
import type { Photo } from '../domain/types'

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

export async function photoFromFile(file: Blob): Promise<Photo> {
  const image = await openImage(file)
  const { naturalWidth, naturalHeight } = image
  const scale = Math.min(1, LONGEST_SIDE / Math.max(naturalWidth, naturalHeight))
  const width = Math.max(1, Math.round(naturalWidth * scale))
  const height = Math.max(1, Math.round(naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.fillStyle = '#FFFFFF'
  context.fillRect(0, 0, width, height)
  context.drawImage(image, 0, 0, width, height)
  const jpeg = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  canvas.width = 0
  canvas.height = 0
  if (!jpeg) throw new Error('The photo could not be saved as a JPEG')
  return newPhoto({ bytes: new Uint8Array(await jpeg.arrayBuffer()), width, height })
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
        url = URL.createObjectURL(new Blob([photo.bytes], { type: 'image/jpeg' }))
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
