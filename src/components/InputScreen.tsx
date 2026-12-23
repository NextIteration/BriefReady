import { AlertCircle, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { AnalysisProgress } from '@/components/AnalysisProgress'
import { BackupControls } from '@/components/BackupControls'
import { BeforeAfterExample } from '@/components/BeforeAfterExample'
import { RecentProjects } from '@/components/RecentProjects'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { EXAMPLE_PRESETS } from '@/data/mockSamples'
import { useBriefStore } from '@/store/useBriefStore'
import {
  MAX_REQUEST_LENGTH,
  PROJECT_TYPE_LABELS,
  type ExampleRequestPreset,
  type ProjectType,
} from '@/types/brief'

export function InputScreen() {
  const {
    draftRequest,
    draftProjectType,
    isAnalyzing,
    analysisError,
    isOffline,
    review,
    setDraftRequest,
    setDraftProjectType,
    analyzeRequest,
    setActiveScreen,
  } = useBriefStore()

  const charCount = draftRequest.length
  const isOverLimit = charCount > MAX_REQUEST_LENGTH
  const isEmpty = draftRequest.trim().length === 0

  const handleLoadPreset = (preset: ExampleRequestPreset) => {
    setDraftRequest(preset.requestText)
    setDraftProjectType(preset.projectType)
    toast.info(`Loaded ${preset.languageLabel} example. You can edit it before analysing.`)
  }

  const handleAnalyse = async () => {
    const ok = await analyzeRequest(draftRequest, draftProjectType)
    if (ok) {
      const saved = useBriefStore.getState().review?.isSimulated
      toast.success(
        saved
          ? 'Showing a saved example (the live AI was not reachable). Review it below.'
          : 'Analysis complete. Review the extracted brief below.'
      )
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-balance text-foreground sm:text-3xl">
          Paste a client's message. See what they really asked for, and what to ask next.
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Works with English, Manglish and Hinglish.
        </p>
      </div>

      <BeforeAfterExample />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-extrabold tracking-tight text-foreground">
          New project brief
        </h2>
        {review && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setActiveScreen('review')}
          >
            Return to last review
            <ArrowRight className="size-3.5" />
          </Button>
        )}
      </div>

      <Card className="border border-border bg-card shadow-none ring-0">
        <CardContent className="space-y-5 pt-1">
          <div className="space-y-4">
            <div className="space-y-1.5 sm:w-64">
              <label
                htmlFor="project-type-select"
                className="block text-sm font-semibold text-foreground"
              >
                Project type
              </label>
              <Select
                value={draftProjectType}
                onValueChange={(value) => setDraftProjectType(value as ProjectType)}
                disabled={isAnalyzing}
              >
                <SelectTrigger
                  id="project-type-select"
                  className="h-11 w-full border-border bg-surface-input text-foreground"
                >
                  <SelectValue placeholder="Select project type" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(PROJECT_TYPE_LABELS) as ProjectType[]).map((type) => (
                    <SelectItem key={type} value={type}>
                      {PROJECT_TYPE_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-foreground">
                Try an example
              </span>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {EXAMPLE_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isAnalyzing}
                    onClick={() => handleLoadPreset(preset)}
                    className="h-auto min-h-11 justify-start border-border bg-surface-input py-2 whitespace-normal text-foreground hover:bg-secondary sm:justify-center"
                  >
                    Try: {preset.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="client-request-input"
                className="text-sm font-medium text-foreground"
              >
                Original client request
              </label>
              <span
                className={`text-xs tabular-nums ${
                  isOverLimit ? 'font-medium text-destructive' : 'text-muted-foreground'
                }`}
              >
                {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
              </span>
            </div>

            <Textarea
              id="client-request-input"
              value={draftRequest}
              onChange={(e) => setDraftRequest(e.target.value)}
              disabled={isAnalyzing}
              rows={9}
              placeholder="Paste the client's WhatsApp message, email, or call notes here..."
              aria-invalid={Boolean(analysisError?.type === 'validation' || isOverLimit)}
              className="min-h-48 resize-y border-border bg-surface-input px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-primary/20"
            />

            {isOverLimit && (
              <p className="text-xs font-medium text-destructive">
                Input exceeds the {MAX_REQUEST_LENGTH.toLocaleString()} character limit by{' '}
                {(charCount - MAX_REQUEST_LENGTH).toLocaleString()} characters.
              </p>
            )}
          </div>

          {analysisError && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-status-missing-bg px-3.5 py-3 text-sm text-status-missing-fg sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{analysisError.message}</span>
              </div>
              {analysisError.type !== 'validation' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAnalyse}
                  disabled={isAnalyzing || isOffline}
                  className="shrink-0 border-destructive/30 bg-surface-input text-status-missing-fg hover:bg-surface-input/80"
                >
                  Retry
                </Button>
              )}
            </div>
          )}

          <AnalysisProgress active={isAnalyzing} />

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-status-confirmed-fg" />
              <span>
                Phone numbers and email addresses are masked locally before analysis.
              </span>
            </div>

            <Button
              type="button"
              size="lg"
              disabled={isAnalyzing || isOverLimit || isEmpty}
              onClick={handleAnalyse}
              className="h-12 bg-primary px-6 text-[15px] font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              {isAnalyzing ? (
                'Analysing request...'
              ) : (
                <>
                  <Sparkles className="size-4" />
                  Analyse Request
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
      <RecentProjects />
      <BackupControls />
    </div>
  )
}
