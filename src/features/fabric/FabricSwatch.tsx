export function FabricSwatch({ color }: { color: string | undefined }) {
  return (
    <span
      className="size-7 shrink-0 rounded border border-ink/30"
      style={{ backgroundColor: color ?? '#FFFFFF' }}
    />
  )
}
