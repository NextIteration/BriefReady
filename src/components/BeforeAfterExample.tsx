/**
 * Static "message in, checked brief out" example for the first screen.
 * No AI call: the text below is written by hand.
 */

const TONES = {
  Confirmed: 'bg-status-confirmed-bg text-status-confirmed-fg',
  Unclear: 'bg-status-unclear-bg text-status-unclear-fg',
  Missing: 'bg-status-missing-bg text-status-missing-fg',
} as const

type Status = keyof typeof TONES

const POINTS: { status: Status; title: string; quote: string | null }[] = [
  { status: 'Confirmed', title: 'Website for the bakery', quote: 'oru website venam' },
  { status: 'Confirmed', title: 'Show the menu', quote: 'menu kanikkanam' },
  { status: 'Unclear', title: 'Simple design', quote: 'simple aayirikkanam' },
  { status: 'Missing', title: 'Budget', quote: null },
]

function Highlight({ status, children }: { status: Status; children: string }) {
  return <mark className={`rounded px-1 py-0.5 ${TONES[status]}`}>{children}</mark>
}

export function BeforeAfterExample() {
  return (
    <section
      aria-label="Example: a client message and what BriefReady finds in it"
      className="grid gap-3 sm:grid-cols-2"
    >
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-xs font-semibold text-muted-foreground">Client's message</p>
        <p className="mt-2 text-sm leading-7 text-foreground">
          bro ente bakery-kku <Highlight status="Confirmed">oru website venam</Highlight>,{' '}
          <Highlight status="Confirmed">menu kanikkanam</Highlight>,{' '}
          <Highlight status="Unclear">simple aayirikkanam</Highlight>
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-xs font-semibold text-muted-foreground">What BriefReady finds</p>
        <ul className="mt-2 space-y-2.5">
          {POINTS.map((point) => (
            <li key={point.title} className="flex items-start gap-2.5">
              <span
                className={`w-20 shrink-0 rounded-md py-0.5 text-center text-xs font-semibold ${TONES[point.status]}`}
              >
                {point.status}
              </span>
              <span className="min-w-0 text-sm text-foreground">
                <span className="block font-medium">{point.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {point.quote ? (
                    <Highlight status={point.status}>{point.quote}</Highlight>
                  ) : (
                    'Not in the message, so ask the client.'
                  )}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
