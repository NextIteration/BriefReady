import { CheckCircle2, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { DeliverableItem } from '@/types/brief'

interface ChecklistPanelProps {
  deliverables: DeliverableItem[]
}

/**
 * Integration placeholder for Member 3 (ChecklistPanel).
 */
export function ChecklistPanel({ deliverables }: ChecklistPanelProps) {
  return (
    <Card className="border border-border bg-card shadow-none ring-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="font-heading text-lg font-normal text-foreground">
            Deliverables Checklist
          </CardTitle>
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            Member 3 module
          </span>
        </div>
        <CardDescription className="text-xs">
          Distinguishes confirmed deliverables from unresolved scope items.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {deliverables.length === 0 ? (
          <p className="text-xs text-muted-foreground">No deliverables listed yet.</p>
        ) : (
          <ul className="space-y-2">
            {deliverables.map((item) => {
              const isConfirmed = item.status === 'confirmed'
              return (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-input px-3 py-2.5 text-sm"
                >
                  <div className="flex items-start gap-2.5">
                    {isConfirmed ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-confirmed-fg" />
                    ) : (
                      <Clock className="mt-0.5 size-4 shrink-0 text-status-unclear-fg" />
                    )}
                    <div>
                      <div className="font-medium text-foreground">{item.title}</div>
                      {item.note && (
                        <div className="text-xs text-muted-foreground">{item.note}</div>
                      )}
                    </div>
                  </div>

                  <Badge
                    variant="outline"
                    className={
                      isConfirmed
                        ? 'shrink-0 border-status-confirmed-fg/20 bg-status-confirmed-bg text-status-confirmed-fg'
                        : 'shrink-0 border-status-unclear-fg/20 bg-status-unclear-bg text-status-unclear-fg'
                    }
                  >
                    {isConfirmed ? 'Confirmed' : 'Unresolved'}
                  </Badge>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
