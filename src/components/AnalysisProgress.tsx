import { useEffect, useState } from 'react'
import { Check, Circle, Loader2 } from 'lucide-react'
import { PROGRESS_STEPS, SLOW_MESSAGE, progressAt } from '@/lib/progressSteps'

/**
 * The steps shown while the AI works. Keep it mounted and switch `active`:
 * screen readers only announce changes to a live region that already exists.
 */
export function AnalysisProgress({ active }: { active: boolean }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!active) return
    const start = Date.now()
    const timer = setInterval(() => setElapsed(Date.now() - start), 250)
    return () => {
      clearInterval(timer)
      setElapsed(0)
    }
  }, [active])

  const { step, slow } = progressAt(elapsed)

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {active ? `${PROGRESS_STEPS[step]}. ${slow ? SLOW_MESSAGE : ''}` : ''}
      </p>

      {active && (
        <div className="space-y-2 rounded-lg border border-border bg-surface-input px-3.5 py-3">
          <ol className="space-y-1.5">
            {PROGRESS_STEPS.map((label, index) => (
              <li
                key={label}
                aria-current={index === step ? 'step' : undefined}
                className={`flex items-center gap-2.5 text-sm ${
                  index === step ? 'font-semibold text-foreground' : 'text-muted-foreground'
                }`}
              >
                {index < step ? (
                  <Check aria-hidden="true" className="size-4 shrink-0 text-status-confirmed-fg" />
                ) : index === step ? (
                  <Loader2
                    aria-hidden="true"
                    className="size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none"
                  />
                ) : (
                  <Circle aria-hidden="true" className="size-4 shrink-0 opacity-40" />
                )}
                {label}
              </li>
            ))}
          </ol>
          {slow && <p className="text-sm text-muted-foreground">{SLOW_MESSAGE}</p>}
        </div>
      )}
    </>
  )
}
