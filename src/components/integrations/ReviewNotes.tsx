import { AlertTriangle, MessageCircleQuestion, PenLine } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ProjectReview } from '@/types/brief'

/**
 * Integration: shows (1) vague words the client used, with their exact quote,
 * and (2) things that changed after the client's answers were added.
 * Renders nothing when there is nothing to show.
 */
export function ReviewNotes({
  review,
  show,
}: {
  review: ProjectReview
  /** 'changes' goes with the requirements, 'questions' with the client questions. */
  show: 'changes' | 'questions'
}) {
  const vague = show === 'questions' ? (review.vagueTerms ?? []) : []
  const notes = show === 'changes' ? (review.changeNotes ?? []) : []
  const answers = show === 'questions' ? (review.clientAnswers ?? []) : []

  return (
    <>
      {notes.length > 0 && (
        <div className="rounded-lg bg-status-unclear-bg p-4"><Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-4" aria-hidden="true" />
              Changes after the client&rsquo;s answers
            </CardTitle>
            <CardDescription>
              Check these before you share the brief. Nothing was changed silently.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {notes.map((note, index) => (
                <li key={`${note.title}-${index}`} className="flex gap-2">
                  {note.kind === 'conflict' ? (
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                  ) : (
                    <PenLine className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    <strong>{note.title}:</strong> {note.message}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card></div>
      )}

      {vague.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageCircleQuestion className="size-4" aria-hidden="true" />
              Vague words to clarify
            </CardTitle>
            <CardDescription>
              Words the client used that can mean different things. They are not treated as facts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {vague.map((v, index) => (
                <li key={`${v.term}-${index}`}>
                  <strong>&ldquo;{v.term}&rdquo;</strong>
                  <span className="text-muted-foreground"> in: &ldquo;{v.quote}&rdquo;</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {answers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Client answers added</CardTitle>
            <CardDescription>
              These are part of the request text the review was built from.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {answers.map((a, index) => (
                <li key={index}>
                  <span className="text-muted-foreground">{a.question}</span>
                  <br />
                  <strong>{a.answer}</strong>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  )
}
