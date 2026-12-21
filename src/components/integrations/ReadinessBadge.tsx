import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { RequirementItem } from '@/types/brief'

interface ReadinessBadgeProps {
  requirements: RequirementItem[]
}

/**
 * Integration placeholder for Member 2 (ReadinessBadge).
 * Displays requirement counts and a temporary UI-only readiness summary.
 */
export function ReadinessBadge({ requirements }: ReadinessBadgeProps) {
  const confirmedCount = requirements.filter((r) => r.status === 'confirmed').length
  const unclearCount = requirements.filter((r) => r.status === 'unclear').length
  const missingCount = requirements.filter((r) => r.status === 'missing').length

  const isReady = missingCount === 0 && unclearCount === 0 && confirmedCount > 0
  const needsClarification = missingCount === 0 && unclearCount > 0

  const statusConfig = isReady
    ? {
        label: 'Ready for brief',
        badgeClass: 'bg-status-confirmed-bg text-status-confirmed-fg border-status-confirmed-fg/20',
        icon: CheckCircle2,
        feedback: 'All captured requirements are confirmed with no missing decisions.',
      }
    : needsClarification
      ? {
          label: 'Needs clarification',
          badgeClass: 'bg-status-unclear-bg text-status-unclear-fg border-status-unclear-fg/20',
          icon: HelpCircle,
          feedback: `${unclearCount} unclear statement${unclearCount === 1 ? '' : 's'} should be confirmed with the client.`,
        }
      : {
          label: 'Not ready',
          badgeClass: 'bg-status-missing-bg text-status-missing-fg border-status-missing-fg/20',
          icon: AlertTriangle,
          feedback: `${missingCount} missing decision${missingCount === 1 ? '' : 's'} and ${unclearCount} unclear item${unclearCount === 1 ? '' : 's'} remain.`,
        }

  const StatusIcon = statusConfig.icon

  return (
    <Card className="border border-border bg-card shadow-none ring-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="font-heading text-lg font-normal text-foreground">
            Project Readiness
          </CardTitle>
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            Member 2 module
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={`h-6 gap-1.5 px-2.5 text-xs font-medium ${statusConfig.badgeClass}`}
          >
            <StatusIcon className="size-3.5" />
            {statusConfig.label}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-border bg-status-confirmed-bg/70 px-2 py-2">
            <div className="text-lg font-semibold text-status-confirmed-fg tabular-nums">
              {confirmedCount}
            </div>
            <div className="text-[11px] font-medium text-status-confirmed-fg">Confirmed</div>
          </div>
          <div className="rounded-lg border border-border bg-status-unclear-bg/70 px-2 py-2">
            <div className="text-lg font-semibold text-status-unclear-fg tabular-nums">
              {unclearCount}
            </div>
            <div className="text-[11px] font-medium text-status-unclear-fg">Unclear</div>
          </div>
          <div className="rounded-lg border border-border bg-status-missing-bg/70 px-2 py-2">
            <div className="text-lg font-semibold text-status-missing-fg tabular-nums">
              {missingCount}
            </div>
            <div className="text-[11px] font-medium text-status-missing-fg">Missing</div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">{statusConfig.feedback}</p>
      </CardContent>
    </Card>
  )
}
