import type { AppliqueDesign } from '../../domain/types'
import { nextSlot } from '../blocks/blockSlots'

export type DesignSlot = AppliqueDesign['slots'][number]

export function nextDesignSlot(slots: DesignSlot[]): DesignSlot | null {
  const slot = nextSlot(slots.map((existing) => ({ ...existing, defaultFabricId: null })))
  return slot && { id: slot.id, label: slot.label, color: slot.color }
}

export function slotName({ id, label }: DesignSlot): string {
  return label.trim() || `Fabric ${id}`
}
