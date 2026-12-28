import { changeSettings } from '../../data/database'
import { correctionAfterMeasuring, RULER_LENGTH } from '../../domain/templates'
import { Button } from '../../ui/Button'
import { InchesField } from '../../ui/InchesField'
import { showToast } from '../../ui/toasts'

export function PrinterCheck({ correction }: { correction: number }) {
  const save = async (measured: number) => {
    const result = correctionAfterMeasuring(correction, measured)
    if (result.status === 'checkPrinter') {
      showToast('That is too far off. Check that the printer is set to 100% or Actual Size.')
      return
    }
    await changeSettings({ printerCorrection: result.correction })
    showToast('Saved. Print again and measure the new line.')
  }

  return (
    <section className="rounded-xl border border-ink/15 bg-white p-4">
      <h2 className="text-2xl">Check the size</h2>
      <p className="mt-1">
        Print at 100% or Actual Size. Measure the line before you cut. If it is not 6", type what
        you measured.
      </p>
      <div className="mt-3 max-w-60">
        <InchesField
          label="The 6 inch line measures"
          value={RULER_LENGTH}
          min={1}
          max={20}
          onChange={(measured) => void save(measured)}
        />
      </div>
      {correction !== 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p>Prints are drawn at {(correction * 100).toFixed(1)}% to suit your printer.</p>
          <Button onClick={() => void changeSettings({ printerCorrection: 1 })}>
            Back to 100%
          </Button>
        </div>
      )}
    </section>
  )
}
