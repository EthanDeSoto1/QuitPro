import type { FabricNeed, QuiltPlan, Yardage } from '../../domain/quiltYardage'
import { formatEighths, formatInches, formatSize } from '../../domain/units'

export function yardsText(eighthYards: number): string {
  return `${formatEighths(eighthYards)} yd`
}

function neededText(needed: Yardage): string {
  if (needed.status === 'ready') return yardsText(needed.eighthYards)
  return needed.status === 'needsWideFabric' ? 'Needs wide fabric' : 'Not supported yet'
}

export function yardageLine({ use, needed, owned, toBuy }: FabricNeed) {
  const buyText = toBuy === 0 ? 'Nothing' : toBuy === null ? '?' : yardsText(toBuy)
  return { use, needed: neededText(needed), owned: yardsText(owned), toBuy: buyText }
}

export function problemText({ needed, use }: FabricNeed): string | null {
  if (needed.status === 'needsWideFabric') {
    return `${use.name} has a piece of ${formatSize(needed.width, needed.height)}. That is wider than the fabric.`
  }
  if (needed.status === 'directionalTriangles') {
    return `${use.name} has an up and a down, and it is used in triangles. The app cannot work out that yardage yet.`
  }
  return null
}

export function backingText({ backing }: QuiltPlan): string {
  const { panels, panelLength, seams } = backing
  if (seams === 'none') return `One length of ${formatInches(panelLength)}.`
  const direction = seams === 'upright' ? 'running up and down' : 'running side to side'
  return `${panels} lengths of ${formatInches(panelLength)}, joined with ½" seams ${direction}.`
}

export function bindingText({ binding }: QuiltPlan): string {
  return `${binding.strips} strips, each ${formatInches(binding.stripWidth)} wide and as long as the fabric is wide.`
}

export function battingText({ batting }: QuiltPlan): string {
  return `${formatSize(batting.width, batting.height)}, which is 4" extra on every side.`
}
