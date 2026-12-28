import { type QuiltShape, quiltSize } from '../../domain/quiltLayout'
import type { QuiltStatus } from '../../domain/types'
import { formatSize } from '../../domain/units'

export const statusLabels: Record<QuiltStatus, string> = {
  planning: 'Planning',
  cutting: 'Cutting',
  sewing: 'Sewing',
  quilting: 'Quilting',
  finished: 'Finished',
}

export const statusOptions = (Object.keys(statusLabels) as QuiltStatus[]).map((value) => ({
  value,
  label: statusLabels[value],
}))

export function describeSize(quilt: QuiltShape): string {
  const { width, height } = quiltSize(quilt)
  return formatSize(width, height)
}
