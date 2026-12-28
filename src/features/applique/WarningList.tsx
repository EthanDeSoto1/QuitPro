import type { AppliqueWarning } from '../../domain/applique'
import type { AppliquePiece } from '../../domain/types'

type WarningListProps = {
  warnings: AppliqueWarning[]
  pieces: AppliquePiece[]
  onSelect: (ids: string[]) => void
}

export function WarningList({ warnings, pieces, onSelect }: WarningListProps) {
  const nameOf = (pieceId: string) =>
    pieces.find((piece) => piece.id === pieceId)?.name || 'Unnamed piece'

  const describe = (warning: AppliqueWarning): string => {
    const name = nameOf(warning.pieceId)
    switch (warning.kind) {
      case 'crossesItself':
        return `The edge of ${name} crosses itself, so it cannot be cut out.`
      case 'narrow':
        return `${name} has a part narrower than ¼". That is hard to cut and stitch.`
      case 'thinOverlap':
        return `${name} and ${nameOf(warning.otherId)} overlap by less than ¼". A gap can open there after stitching.`
    }
  }

  if (warnings.length === 0) return null
  return (
    <section aria-label="Things to check">
      <h2 className="text-2xl">Things to check</h2>
      <ul className="mt-2 grid gap-1.5">
        {warnings.map((warning, index) => (
          <li key={index}>
            <button
              type="button"
              className="min-h-11 w-full rounded-xl border border-rose bg-white px-3 py-2 text-left"
              onClick={() =>
                onSelect(
                  warning.kind === 'thinOverlap'
                    ? [warning.pieceId, warning.otherId]
                    : [warning.pieceId],
                )
              }
            >
              {describe(warning)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
