import type { GuideStep } from '../../domain/guide'
import type { SlotId } from '../../domain/types'
import { Diagram } from '../../ui/Diagram'
import { Fractions } from '../../ui/Fractions'

type SlotColors = ReadonlyMap<SlotId, string>

type StepCardProps = { step: GuideStep; number: number; colors: SlotColors }

export function StepCard({ step, number, colors }: StepCardProps) {
  return (
    <li className="rounded-xl border border-ink/15 bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-body text-xl">
            <Fractions>{`${number}. ${step.title}`}</Fractions>
          </h3>
          {step.lines.map((line) => (
            <p key={line} className="mt-1">
              <Fractions>{line}</Fractions>
            </p>
          ))}
        </div>
        {step.location && (
          <Diagram
            frame={step.location}
            colors={colors}
            label="Where it goes in the block"
            className="w-20 shrink-0"
          />
        )}
      </div>
      {step.frames.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-6">
          {step.frames.map((frame, index) => (
            <Diagram key={index} frame={frame} colors={colors} className="h-32 max-w-full" />
          ))}
        </div>
      )}
    </li>
  )
}
