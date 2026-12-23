import { useId, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

interface ReviewSectionProps {
  title: string
  /** Short text shown in the header, e.g. "5 pending". Visible even when closed. */
  summary: string
  /** Extra class for the summary text, e.g. a status colour. */
  summaryClassName?: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}

/**
 * One collapsible card on the Review page.
 * The content stays mounted while closed, so half-typed answers are never lost.
 */
export function ReviewSection({
  title,
  summary,
  summaryClassName = 'text-muted-foreground',
  open,
  onToggle,
  children,
}: ReviewSectionProps) {
  const id = useId()

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-xl border border-border bg-card">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-3.5 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-5"
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <span id={`${id}-title`} className="text-[17px] font-bold text-foreground">
              {title}
            </span>
            <span className={`font-sans text-sm font-medium ${summaryClassName}`}>{summary}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>
      </h2>
      <div id={`${id}-body`} hidden={!open} className="review-section-body px-4 pb-5 sm:px-5">
        {children}
      </div>
    </section>
  )
}
