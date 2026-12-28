import { useEffect, useState } from 'react'
import type { Photo } from '../../domain/types'
import { Dialog } from '../../ui/Dialog'
import { cropPhoto, type LoadedPhoto, type PhotoArea, photoBlob } from '../../ui/photos'
import { showToast } from '../../ui/toasts'
import { CropStep } from './CropStep'
import { MeasureStep } from './MeasureStep'

export type PreparedPhoto = { photo: Photo; color: string; pixelsPerInch: number | null }

type PhotoFabricDialogProps = {
  photo: Photo
  onReady: (prepared: PreparedPhoto) => void
  onClose: () => void
}

export function PhotoFabricDialog({ photo, onReady, onClose }: PhotoFabricDialogProps) {
  const [step, setStep] = useState<'measure' | 'crop'>('measure')
  const [pixelsPerInch, setPixelsPerInch] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const loaded = usePhotoUrl(photo)

  const goToCrop = (measured: number | null) => {
    setPixelsPerInch(measured)
    setStep('crop')
  }

  const crop = async (area: PhotoArea) => {
    setIsSaving(true)
    try {
      onReady({ ...(await cropPhoto(photo, area)), pixelsPerInch })
    } catch {
      setIsSaving(false)
      showToast('The photo could not be cropped. Try again.')
    }
  }

  return (
    <Dialog title={step === 'measure' ? 'Measure the photo' : 'Choose the part to use'} onClose={onClose}>
      {loaded && step === 'measure' && (
        <MeasureStep photo={loaded} onMeasured={goToCrop} onSkip={() => goToCrop(null)} />
      )}
      {loaded && step === 'crop' && (
        <CropStep
          photo={loaded}
          isSaving={isSaving}
          onBack={() => setStep('measure')}
          onCrop={(area) => void crop(area)}
        />
      )}
    </Dialog>
  )
}

export function usePhotoUrl(photo: Photo | null): LoadedPhoto | null {
  const [loaded, setLoaded] = useState<LoadedPhoto | null>(null)
  useEffect(() => {
    if (!photo) return
    const url = URL.createObjectURL(photoBlob(photo))
    setLoaded({ id: photo.id, url, width: photo.width, height: photo.height })
    return () => {
      URL.revokeObjectURL(url)
      setLoaded(null)
    }
  }, [photo])
  return loaded
}
