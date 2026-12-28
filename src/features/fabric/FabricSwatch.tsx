import type { FabricId } from '../../domain/types'
import { usePrints } from './prints'

type FabricSwatchProps = {
  color: string | undefined
  fabricId?: FabricId | null
  className?: string
}

export function FabricSwatch({ color, fabricId, className = 'size-7' }: FabricSwatchProps) {
  const print = usePrints().get(fabricId ?? '')
  return (
    <span
      className={`block shrink-0 rounded border border-ink/30 bg-cover bg-center ${className}`}
      style={{
        backgroundColor: color ?? '#FFFFFF',
        backgroundImage: print && `url("${print.url}")`,
      }}
    />
  )
}
