import { useState } from 'react'
import { Check, Copy, MessageSquareText, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import type { ClarificationQuestion } from '@/types/brief'

interface QuestionsPanelProps {
  questions: ClarificationQuestion[]
  onSaveAnswers: (answersById: Record<string, string>) => void
}

/**
 * Integration placeholder for Member 2 (QuestionsPanel).
 * Typing answers does not trigger AI reanalysis.
 */
export function QuestionsPanel({ questions, onSaveAnswers }: QuestionsPanelProps) {
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const q of questions) {
      initial[q.id] = q.answer
    }
    return initial
  })
  const [copied, setCopied] = useState(false)

  const hasUnsavedAnswers = questions.some(
    (q) => (draftAnswers[q.id] ?? '') !== q.answer
  )

  const handleCopyQuestions = async () => {
    if (questions.length === 0) return
    const formatted = questions
      .map((q, idx) => `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}`)
      .join('\n')

    try {
      await navigator.clipboard.writeText(formatted)
      setCopied(true)
      toast.success('Clarification questions copied to clipboard.')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy questions. Please check clipboard permissions.')
    }
  }

  const handleSaveAndReview = () => {
    onSaveAnswers(draftAnswers)
    toast.success('Clarification answers saved locally.')
  }

  const priorityBadgeClass = (priority: ClarificationQuestion['priority']) => {
    if (priority === 'high') {
      return 'bg-status-missing-bg text-status-missing-fg border-status-missing-fg/20'
    }
    if (priority === 'medium') {
      return 'bg-status-unclear-bg text-status-unclear-fg border-status-unclear-fg/20'
    }
    return 'bg-secondary text-secondary-foreground border-border'
  }

  return (
    <Card className="border border-border bg-card shadow-none ring-0">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="font-heading text-lg font-normal text-foreground">
                Client Clarification Questions
              </CardTitle>
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Member 2 module
              </span>
            </div>
            <CardDescription className="mt-0.5 text-xs">
              Send these questions to the client or record their answers below.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyQuestions}
            disabled={questions.length === 0}
            className="border-border bg-surface-input"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? 'Copied' : 'Copy Questions'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {questions.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-input px-3 py-4 text-xs text-muted-foreground">
            <MessageSquareText className="size-4 shrink-0" />
            <span>No clarification questions generated for this review.</span>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {questions.map((item, idx) => (
                <div
                  key={item.id}
                  className="space-y-2 rounded-lg border border-border bg-surface-input p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">
                      <span className="mr-1.5 text-muted-foreground">{idx + 1}.</span>
                      {item.question}
                    </p>
                    <Badge
                      variant="outline"
                      className={`shrink-0 text-[11px] capitalize ${priorityBadgeClass(item.priority)}`}
                    >
                      {item.priority}
                    </Badge>
                  </div>

                  <Textarea
                    value={draftAnswers[item.id] ?? ''}
                    onChange={(e) =>
                      setDraftAnswers((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    rows={2}
                    placeholder="Record client's answer here (does not trigger AI reanalysis)..."
                    className="min-h-16 resize-y border-border bg-background/50 text-sm focus-visible:border-primary focus-visible:ring-primary/20"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">
                {hasUnsavedAnswers
                  ? 'You have unsaved clarification answers.'
                  : 'All answers saved locally.'}
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveAndReview}
                disabled={!hasUnsavedAnswers}
                className="bg-primary text-primary-foreground hover:bg-primary-hover"
              >
                <Save className="size-3.5" />
                Save & Review
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
