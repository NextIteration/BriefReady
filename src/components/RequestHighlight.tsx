import { useEffect, useMemo, useRef } from 'react'
import { Info, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { RequirementItem } from '@/types/brief'

interface RequestHighlightProps {
  originalRequest: string
  /** All requirements: their quotes are coloured by status (solid line = confirmed, dashed = unclear). */
  requirements: RequirementItem[]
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

interface Segment {
  text: string
  status: 'confirmed' | 'unclear' | null
  isSelected: boolean
}

/** Split the request into plain and quoted parts. The selected quote always wins an overlap. */
function buildSegments(
  text: string,
  requirements: RequirementItem[],
  selected: RequirementItem | null
): Segment[] {
  const taken: Array<{ start: number; end: number; item: RequirementItem }> = []
  const ordered = selected
    ? [selected, ...requirements.filter((r) => r.id !== selected.id)]
    : requirements

  for (const item of ordered) {
    if (item.status === 'missing') continue
    const range = findQuoteRange(text, item)
    if (!range) continue
    if (taken.some((t) => range.start < t.end && t.start < range.end)) continue
    taken.push({ start: range.start, end: range.end, item })
  }
  taken.sort((a, b) => a.start - b.start)

  const segments: Segment[] = []
  let at = 0
  for (const { start, end, item } of taken) {
    if (start > at) segments.push({ text: text.slice(at, start), status: null, isSelected: false })
    segments.push({
      text: text.slice(start, end),
      status: item.status === 'confirmed' ? 'confirmed' : 'unclear',
      isSelected: item.id === selected?.id,
    })
    at = end
  }
  if (at < text.length) segments.push({ text: text.slice(at), status: null, isSelected: false })
  return segments
}

export function RequestHighlight({
  originalRequest,
  requirements,
  selectedRequirement,
  onClearSelection,
}: RequestHighlightProps) {
  const markRef = useRef<HTMLElement | null>(null)

  const match = useMemo(
    () => findQuoteRange(originalRequest, selectedRequirement),
    [originalRequest, selectedRequirement]
  )

  const segments = useMemo(
    () => buildSegments(originalRequest, requirements, selectedRequirement),
    [originalRequest, requirements, selectedRequirement]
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

      <div className="text-base leading-loose whitespace-pre-wrap text-foreground">
        {segments.map((segment, index) =>
          segment.status === null ? (
            <span key={index}>{segment.text}</span>
          ) : (
            <mark
              key={index}
              ref={segment.isSelected ? markRef : undefined}
              className={`scroll-mt-24 rounded-sm border-b-2 px-0.5 py-0.5 ${
                segment.status === 'confirmed'
                  ? 'border-solid border-status-confirmed-fg bg-status-confirmed-bg text-status-confirmed-fg'
                  : 'border-dashed border-status-unclear-fg bg-status-unclear-bg text-status-unclear-fg'
              } ${segment.isSelected ? 'font-semibold ring-2 ring-primary' : ''}`}
            >
              {segment.text}
            </mark>
          )
        )}
      </div>
    </div>
  )
}
