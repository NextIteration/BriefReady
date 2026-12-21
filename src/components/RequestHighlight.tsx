import { useEffect, useMemo, useRef } from 'react'
import { Info, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { RequirementItem } from '@/types/brief'

interface RequestHighlightProps {
  originalRequest: string
  selectedRequirement: RequirementItem | null
  onClearSelection: () => void
}

interface MatchRange {
  start: number
  end: number
  isExact: boolean
  isAmbiguous: boolean
}

function findQuoteRange(
  text: string,
  requirement: RequirementItem | null
): MatchRange | null {
  if (!requirement || !requirement.supportingQuote) {
    return null
  }

  const quote = requirement.supportingQuote.trim()
  if (!quote) {
    return null
  }

  if (
    requirement.quoteOffset &&
    requirement.quoteOffset.start >= 0 &&
    requirement.quoteOffset.end <= text.length &&
    requirement.quoteOffset.start < requirement.quoteOffset.end
  ) {
    return {
      start: requirement.quoteOffset.start,
      end: requirement.quoteOffset.end,
      isExact: true,
      isAmbiguous: false,
    }
  }

  const exactIndex = text.indexOf(quote)
  if (exactIndex !== -1) {
    const secondIndex = text.indexOf(quote, exactIndex + quote.length)
    return {
      start: exactIndex,
      end: exactIndex + quote.length,
      isExact: true,
      isAmbiguous: secondIndex !== -1,
    }
  }

  const lowerText = text.toLowerCase()
  const lowerQuote = quote.toLowerCase()
  const ciIndex = lowerText.indexOf(lowerQuote)
  if (ciIndex !== -1) {
    const secondCiIndex = lowerText.indexOf(lowerQuote, ciIndex + lowerQuote.length)
    return {
      start: ciIndex,
      end: ciIndex + lowerQuote.length,
      isExact: false,
      isAmbiguous: secondCiIndex !== -1,
    }
  }

  return null
}

export function RequestHighlight({
  originalRequest,
  selectedRequirement,
  onClearSelection,
}: RequestHighlightProps) {
  const markRef = useRef<HTMLElement | null>(null)

  const match = useMemo(
    () => findQuoteRange(originalRequest, selectedRequirement),
    [originalRequest, selectedRequirement]
  )

  useEffect(() => {
    if (match && markRef.current) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [match])

  const isMissingSelection =
    selectedRequirement &&
    (selectedRequirement.status === 'missing' || !selectedRequirement.supportingQuote)

  const isUnmatchedQuote =
    selectedRequirement &&
    selectedRequirement.status !== 'missing' &&
    Boolean(selectedRequirement.supportingQuote) &&
    !match

  return (
    <div className="space-y-3">
      {selectedRequirement && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-input px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-foreground">
            <Info className="size-3.5 shrink-0 text-primary" />
            {isMissingSelection ? (
              <span>
                <strong>{selectedRequirement.title}:</strong> Missing decision — no supporting quote exists in the original request.
              </span>
            ) : isUnmatchedQuote ? (
              <span>
                <strong>{selectedRequirement.title}:</strong> Exact phrase not matched verbatim in the original text.
              </span>
            ) : (
              <span>
                Highlighting evidence for <strong>{selectedRequirement.title}</strong>
                {match?.isAmbiguous ? ' (showing first matching occurrence)' : ''}.
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onClearSelection}
            className="h-6 px-2 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
            Clear
          </Button>
        </div>
      )}

      <div className="rounded-lg border border-border bg-surface-input p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
        {match ? (
          <>
            {originalRequest.slice(0, match.start)}
            <mark
              ref={markRef}
              className="rounded-sm bg-status-unclear-bg px-1 py-0.5 font-medium text-foreground ring-1 ring-primary/50"
            >
              {originalRequest.slice(match.start, match.end)}
            </mark>
            {originalRequest.slice(match.end)}
          </>
        ) : (
          originalRequest
        )}
      </div>
    </div>
  )
}
