import { useMemo, useState } from 'react'
import { Check, Clock, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { checklistToText, makeChecklistRows, TBC } from '@/lib/brief'
import { useChecklistTicks } from '@/lib/persist'
import { copyText } from '@/lib/share'
import { useBriefStore } from '@/store/useBriefStore'
import type { DeliverableItem } from '@/types/brief'

interface ChecklistPanelProps {
  deliverables: DeliverableItem[]
}

/**
 * Deliverables checklist (Member 3).
 * Only confirmed deliverables can be ticked. Ticks are saved with the project.
 */
export function ChecklistPanel({ deliverables }: ChecklistPanelProps) {
  const [copied, setCopied] = useState(false)

  const reviewId = useBriefStore((s) => s.review?.id)
  const ownerId = useChecklistTicks((s) => s.reviewId)
  const done = useChecklistTicks((s) => s.done)
  const toggle = useChecklistTicks((s) => s.toggle)

  const rows = useMemo(
    () =>
      makeChecklistRows(
        deliverables.map((d) => ({
          id: d.id,
          title: d.title,
          confirmed: d.status === 'confirmed',
          note: d.note,
        })),
        ownerId === reviewId ? done : [],
      ),
    [deliverables, done, ownerId, reviewId],
  )

  const handleCopy = async () => {
    const ok = await copyText(checklistToText(rows))
    if (ok) {
      setCopied(true)
      toast.success('Checklist copied to clipboard.')
      setTimeout(() => setCopied(false), 2000)
    } else {
      toast.error('Could not copy the checklist. Please check clipboard permissions.')
    }
  }

  const tickable = rows.filter((r) => r.confirmed)
  const tickedCount = tickable.filter((r) => r.done).length

  return (
    <Card className="border border-border bg-card shadow-none ring-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="font-heading text-lg font-normal text-foreground">
              Deliverables Checklist
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              Tick items as you finish them. Items still to be confirmed cannot be ticked.
              {tickable.length > 0 && ` ${tickedCount} of ${tickable.length} done.`}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="border-border bg-surface-input"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? 'Copied' : 'Copy checklist'}
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {rows.length === 0 ? (
          <p className="text-xs text-muted-foreground">No deliverables listed yet.</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-input px-3 py-2.5 text-sm"
              >
                <div className="flex items-start gap-2.5">
                  {row.confirmed ? (
                    <Checkbox
                      id={`check-${row.id}`}
                      checked={row.done}
                      disabled={!reviewId}
                      onCheckedChange={() => reviewId && toggle(reviewId, row.id)}
                      aria-label={`Mark "${row.title}" as done`}
                      className="mt-0.5"
                    />
                  ) : (
                    <Clock className="mt-0.5 size-4 shrink-0 text-status-unclear-fg" />
                  )}
                  <div>
                    <label
                      htmlFor={row.confirmed ? `check-${row.id}` : undefined}
                      className={
                        row.done
                          ? 'font-medium text-muted-foreground line-through'
                          : 'font-medium text-foreground'
                      }
                    >
                      {row.title}
                    </label>
                    {row.note && <div className="text-xs text-muted-foreground">{row.note}</div>}
                  </div>
                </div>

                <Badge
                  variant="outline"
                  className={
                    row.confirmed
                      ? 'shrink-0 border-status-confirmed-fg/20 bg-status-confirmed-bg text-status-confirmed-fg'
                      : 'shrink-0 border-status-unclear-fg/20 bg-status-unclear-bg text-status-unclear-fg'
                  }
                >
                  {row.confirmed ? 'Confirmed' : TBC}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
