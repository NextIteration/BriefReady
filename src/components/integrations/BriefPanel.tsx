import { useState } from 'react'
import { Check, Copy, FileDown } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PROJECT_TYPE_LABELS, type ProjectReview } from '@/types/brief'

interface BriefPanelProps {
  review: ProjectReview
}

/**
 * Integration placeholder for Member 3 (BriefPanel).
 * Confirmed items appear directly; unresolved items display as "To be confirmed".
 */
export function BriefPanel({ review }: BriefPanelProps) {
  const [copied, setCopied] = useState(false)

  const confirmed = review.requirements.filter((r) => r.status === 'confirmed')
  const unresolved = review.requirements.filter((r) => r.status !== 'confirmed')

  const buildPlainBrief = () => {
    const lines: string[] = [
      `BriefReady — Project Brief (${PROJECT_TYPE_LABELS[review.projectType]})`,
      '',
      'CONFIRMED REQUIREMENTS',
      ...(confirmed.length > 0
        ? confirmed.map((r) => `- ${r.title} (${r.category}): ${r.value}`)
        : ['- None confirmed yet']),
      '',
      'OPEN / UNRESOLVED ITEMS',
      ...(unresolved.length > 0
        ? unresolved.map((r) => `- ${r.title} (${r.category}): To be confirmed`)
        : ['- None']),
    ]
    return lines.join('\n')
  }

  const handleCopyReview = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainBrief())
      setCopied(true)
      toast.success('Project brief copied to clipboard.')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy project brief. Please check clipboard permissions.')
    }
  }

  return (
    <Card className="border border-border bg-card shadow-none ring-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="font-heading text-lg font-normal text-foreground">
                Project Brief
              </CardTitle>
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Member 3 module
              </span>
            </div>
            <CardDescription className="mt-0.5 text-xs">
              Structured summary separating confirmed scope from items to be confirmed.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyReview}
              className="border-border bg-surface-input"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? 'Copied' : 'Copy Review'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              title="PRD export will be connected to Member 3's PRD module"
              className="border-border bg-surface-input"
            >
              <FileDown className="size-3.5" />
              Download PRD
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 text-sm">
        <div className="space-y-2 rounded-lg border border-border bg-surface-input p-3.5">
          <div className="text-xs font-semibold tracking-wide text-status-confirmed-fg uppercase">
            Confirmed Scope
          </div>
          {confirmed.length === 0 ? (
            <p className="text-xs text-muted-foreground">No confirmed requirements yet.</p>
          ) : (
            <ul className="space-y-2">
              {confirmed.map((item) => (
                <li key={item.id} className="leading-snug">
                  <span className="font-medium text-foreground">{item.title}:</span>{' '}
                  <span className="text-muted-foreground">{item.value}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-border bg-surface-input p-3.5">
          <div className="text-xs font-semibold tracking-wide text-status-unclear-fg uppercase">
            Pending Decisions
          </div>
          {unresolved.length === 0 ? (
            <p className="text-xs text-muted-foreground">All items are confirmed.</p>
          ) : (
            <ul className="space-y-1.5">
              {unresolved.map((item) => (
                <li key={item.id} className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-foreground">{item.title}</span>
                  <span className="shrink-0 rounded bg-status-unclear-bg px-1.5 py-0.5 text-[11px] font-medium text-status-unclear-fg">
                    To be confirmed
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
