import { Button } from './Button'

type StepperProps = {
  label: string
  value: string
  onLess: (() => void) | null
  onMore: (() => void) | null
}

export function Stepper({ label, value, onLess, onMore }: StepperProps) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <span className="mr-1 text-sm font-semibold">{label}</span>
      <Button
        aria-label={`${label}: less`}
        className="px-0 text-2xl"
        disabled={!onLess}
        onClick={() => onLess?.()}
      >
        −
      </Button>
      <span className="min-w-9 text-center text-lg font-semibold">{value}</span>
      <Button
        aria-label={`${label}: more`}
        className="px-0 text-2xl"
        disabled={!onMore}
        onClick={() => onMore?.()}
      >
        +
      </Button>
    </div>
  )
}
