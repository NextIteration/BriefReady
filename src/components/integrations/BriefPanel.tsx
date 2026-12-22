import { useMemo, useState } from 'react'
import { Check, Copy, FileDown, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { reviewToProject } from '@/lib/adapters'
import { briefToMarkdown, briefToText, buildBrief, fileSlug, TBC } from '@/lib/brief'
import { printAsPdf } from '@/lib/exportDocs'
import { copyText, downloadFile } from '@/lib/share'
import type { ProjectReview } from '@/types/brief'

interface BriefPanelProps {
  review: ProjectReview
}

/**
 * Project brief (Member 3).
 * Only confirmed items show a value; everything else shows "To be confirmed".
 */
export function BriefPanel({ review }: BriefPanelProps) {
  const [copied, setCopied] = useState(false)

  const brief = useMemo(() => buildBrief(reviewToProject(review)), [review])

  const handleCopy = async () => {
    const ok = await copyText(briefToText(brief))
    if (ok) {
      setCopied(true)
      toast.success('Project brief copied to clipboard.')
      setTimeout(() => setCopied(false), 2000)
    } else {
      toast.error('Could not copy the brief. Please check clipboard permissions.')
    }
  }

  const handleDownload = () => {
    downloadFile(`${fileSlug(brief.title)}-prd.md`, briefToMarkdown(brief))
    toast.success('PRD downloaded as a Markdown file.')
  }

  return (
    <Card className="border border-border bg-card shadow-none ring-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="font-heading text-lg font-normal text-foreground">
              Project Brief
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              Confirmed scope is separated from items that are still to be confirmed.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopy}
              className="border-border bg-surface-input"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? 'Copied' : 'Copy brief'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownload}
              className="border-border bg-surface-input"
            >
              <FileDown className="size-3.5" />
              Download PRD (.md)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (!printAsPdf(`Project brief: ${brief.title}`, briefToMarkdown(brief))) {
                  toast.error('Could not open the print dialog.')
                }
              }}
              className="border-border bg-surface-input"
            >
              <Printer className="size-3.5" />
              Save as PDF
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 text-sm">
        <div className="space-y-2 rounded-lg border border-border bg-surface-input p-3.5">
          <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Key facts
          </div>
          <ul className="space-y-1.5">
            {brief.keyFacts.map((fact) => (
              <li key={fact.label} className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-foreground">{fact.label}</span>
                {fact.confirmed ? (
                  <span className="text-right text-muted-foreground">{fact.value}</span>
                ) : (
                  <span className="shrink-0 rounded bg-status-unclear-bg px-1.5 py-0.5 text-[11px] font-medium text-status-unclear-fg">
                    {TBC}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2 rounded-lg border border-border bg-surface-input p-3.5">
          <div className="text-xs font-semibold tracking-wide text-status-confirmed-fg uppercase">
            Confirmed Scope
          </div>
          {brief.confirmed.length === 0 ? (
            <p className="text-xs text-muted-foreground">No confirmed requirements yet.</p>
          ) : (
            <ul className="space-y-2">
              {brief.confirmed.map((line) => (
                <li key={line.label} className="leading-snug">
                  <span className="font-medium text-foreground">{line.label}:</span>{' '}
                  {line.value === TBC ? (
                    <span className="rounded bg-status-unclear-bg px-1.5 py-0.5 text-[11px] font-medium text-status-unclear-fg">
                      {TBC}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{line.value}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-border bg-surface-input p-3.5">
          <div className="text-xs font-semibold tracking-wide text-status-unclear-fg uppercase">
            To be confirmed
          </div>
          {brief.toConfirm.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nothing left to confirm.</p>
          ) : (
            <ul className="space-y-1.5">
              {brief.toConfirm.map((line) => (
                <li key={line.label} className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-foreground">{line.label}</span>
                  <span className="shrink-0 rounded bg-status-unclear-bg px-1.5 py-0.5 text-[11px] font-medium text-status-unclear-fg">
                    {TBC}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {brief.outOfScope.length > 0 && (
          <div className="space-y-2 rounded-lg border border-border bg-surface-input p-3.5">
            <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Out of scope (client said so)
            </div>
            <ul className="space-y-1.5">
              {brief.outOfScope.map((line) => (
                <li key={line.label} className="font-medium text-foreground">
                  {line.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
