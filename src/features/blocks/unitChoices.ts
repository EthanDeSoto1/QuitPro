import type { UnitKind } from '../../domain/types'

export const unitChoices: { kind: UnitKind; label: string }[] = [
  { kind: 'square', label: 'Square' },
  { kind: 'rectangle', label: 'Rectangle' },
  { kind: 'hst', label: 'Half-square triangle' },
  { kind: 'qst', label: 'Quarter-square triangle' },
  { kind: 'threeTriangle', label: 'Three triangles' },
  { kind: 'flyingGeese', label: 'Flying geese' },
]
