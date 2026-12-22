import { useState } from 'react'
import { Check, Copy, FileDown, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { makeTitle } from '@/lib/adapters'
import { fileSlug } from '@/lib/brief'
import { printAsPdf, proofPackToMarkdown, proofRows } from '@/lib/exportDocs'
import { copyText, downloadFile } from '@/lib/share'
import type { ProjectReview } from '@/types/brief'

/** Proof Pack: every requirement next to the client's exact words, ready to show the client. */
export function ProofPackPanel({ review }: { review: ProjectReview }) {
  const [copied, setCopied] = useState(false)
  const rows = proofRows(review)
  const withQuote = rows.filter((r) => r.quote)
  const found = withQuote.filter((r) => r.quoteFound).length
  const title = `Proof Pack: ${makeTitle(review.originalRequest)}`

  const handleCopy = async () => {
    const ok = await copyText(proofPackToMarkdown(review))
    if (ok) {
      setCopied(true)
      toast.success('Proof Pack copied to clipboard.')
      setTimeout(() => setCopied(false), 2000)
    } else {
      toast.error('Could not copy. Please check clipboard permissions.')
    }
  }

  return (
    <Card className="border border-border bg-card shadow-none ring-0">
      <CardHeader className="pb-2">
        <CardTitle className="font-heading text-lg font-normal text-foreground">Proof Pack</CardTitle>
        <CardDescription className="text-xs">
          Shows the client where each line came from. {found} of {withQuote.length} quotes were found
          word-for-word in the request.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handleCopy} className="border-border bg-surface-input">
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy Proof Pack'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="border-border bg-surface-input"
          onClick={() => {
            downloadFile(`${fileSlug(review.originalRequest)}-proof-pack.md`, proofPackToMarkdown(review))
            toast.success('Proof Pack downloaded as a Markdown file.')
          }}
        >
          <FileDown className="size-3.5" />
          Download (.md)
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="border-border bg-surface-input"
          onClick={() => {
            if (!printAsPdf(title, proofPackToMarkdown(review))) toast.error('Could not open the print dialog.')
          }}
        >
          <Printer className="size-3.5" />
          Save as PDF
        </Button>
      </CardContent>
    </Card>
  )
}
