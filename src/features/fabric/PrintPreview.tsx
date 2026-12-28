import type { LoadedPhoto } from '../../ui/photos'
import { WIDTH_WHEN_NOT_MEASURED } from './prints'

type PrintPreviewProps = {
  photo: LoadedPhoto
  pixelsPerInch: number | null
  isMirrored: boolean
}

const SQUARE = 12

export function PrintPreview({ photo, pixelsPerInch, isMirrored }: PrintPreviewProps) {
  const width = photo.width / (pixelsPerInch ?? photo.width / WIDTH_WHEN_NOT_MEASURED)
  const height = (width * photo.height) / photo.width
  const repeats = isMirrored ? 2 : 1
  return (
    <figure className="w-56">
      <svg
        viewBox={`0 0 ${SQUARE} ${SQUARE}`}
        role="img"
        aria-label="The print on a 12 inch square"
        className="w-full rounded border border-ink/30"
      >
        <pattern
          id="print-preview"
          patternUnits="userSpaceOnUse"
          width={width * repeats}
          height={height * repeats}
        >
          <image href={photo.url} width={width} height={height} />
          {isMirrored && (
            <>
              <image
                href={photo.url}
                width={width}
                height={height}
                transform={`translate(${width * 2} 0) scale(-1 1)`}
              />
              <image
                href={photo.url}
                width={width}
                height={height}
                transform={`translate(0 ${height * 2}) scale(1 -1)`}
              />
              <image
                href={photo.url}
                width={width}
                height={height}
                transform={`translate(${width * 2} ${height * 2}) scale(-1 -1)`}
              />
            </>
          )}
        </pattern>
        <rect width={SQUARE} height={SQUARE} fill="url(#print-preview)" />
      </svg>
      <figcaption className="mt-1 text-center text-sm">
        {pixelsPerInch ? 'How it looks on a 12" square' : 'Size not set, so this is a guess'}
      </figcaption>
    </figure>
  )
}
