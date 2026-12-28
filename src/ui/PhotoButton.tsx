import { type ChangeEvent, type ReactNode, useRef, useState } from 'react'
import { savePhoto } from '../data/database'
import type { Photo } from '../domain/types'
import { Button } from './Button'
import { photoFromFile } from './photos'
import { showToast } from './toasts'

type PhotoButtonProps = {
  label: string
  tone?: 'plain' | 'confirm'
  children: ReactNode
  onPhoto: (photo: Photo) => void
}

export function PhotoButton({ label, tone, children, onPhoto }: PhotoButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isOpening, setIsOpening] = useState(false)

  const openFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setIsOpening(true)
    try {
      const photo = await photoFromFile(file)
      await savePhoto(photo)
      onPhoto(photo)
    } catch {
      showToast('That picture could not be opened. Try a JPEG or PNG.')
    } finally {
      setIsOpening(false)
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label={label}
        className="hidden"
        onChange={(event) => void openFile(event)}
      />
      <Button tone={tone} disabled={isOpening} onClick={() => inputRef.current?.click()}>
        {isOpening ? 'Opening…' : children}
      </Button>
    </>
  )
}
