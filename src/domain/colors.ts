export function brightness(color: string): number {
  const value = Number.parseInt(color.slice(1), 16)
  const red = (value >> 16) & 255
  const green = (value >> 8) & 255
  const blue = value & 255
  return (red * 299 + green * 587 + blue * 114) / 1000
}

export function isDark(color: string): boolean {
  return brightness(color) < 140
}
