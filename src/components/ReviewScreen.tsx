import { useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Info,
  Loader2,
  Quote,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { RequestHighlight } from '@/components/RequestHighlight'
import { BriefPanel } from '@/components/integrations/BriefPanel'
import { ChecklistPanel } from '@/components/integrations/ChecklistPanel'
import { ProofPackPanel } from '@/components/integrations/ProofPackPanel'
import { ReviewNotes } from '@/components/integrations/ReviewNotes'
import { QuestionsPanel } from '@/components/QuestionsPanel'
import { ReadinessBadge } from '@/components/ReadinessBadge'
import { reviewToProject } from '@/lib/adapters'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useBriefStore } from '@/store/useBriefStore'
import {
  MAX_REQUEST_LENGTH,
  PROJECT_TYPE_LABELS,
  type RequirementImportance,
  type RequirementItem,
  type RequirementStatus,
} from '@/types/brief'

const STATUS_GROUP_META: Array<{
  status: RequirementStatus
  heading: string
  description: string
  badgeClass: string
  icon: typeof CheckCircle2
}> = [
  {
    status: 'confirmed',
    heading: 'Confirmed Requirements',
    description: 'Explicitly stated by the client with supporting evidence.',
    badgeClass: 'bg-status-confirmed-bg text-status-confirmed-fg border-status-confirmed-fg/20',
    icon: CheckCircle2,
  },
  {
    status: 'unclear',
    heading: 'Unclear Statements',
    description: 'Mentioned by the client, but scope or details need confirmation.',
    badgeClass: 'bg-status-unclear-bg text-status-unclear-fg border-status-unclear-fg/20',
    icon: HelpCircle,
  },
  {
    status: 'missing',
    heading: 'Missing Decisions',
    description: 'Not provided in the request — never fabricated from assumptions.',
    badgeClass: 'bg-status-missing-bg text-status-missing-fg border-status-missing-fg/20',
    icon: AlertCircle,
  },
]

export function ReviewScreen() {
  const {
    review,
    isAnalyzing,
    analysisError,
    isOffline,
    selectedRequirementId,
    isEditingRequest,
    isEditingRequirements,
    hasUnsavedChanges,
    setActiveScreen,
    selectRequirement,
    setEditingRequest,
    setEditingRequirements,
    setHasUnsavedChanges,
    analyzeRequest,
    saveRequirementsEdits,
    saveAnswersAndReview,
  } = useBriefStore()

  const [requestDraft, setRequestDraft] = useState('')
  const [requirementsDraft, setRequirementsDraft] = useState<RequirementItem[]>([])
  const [deleteTarget, setDeleteTarget] = useState<RequirementItem | null>(null)

  if (!review) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <Card className="border border-border bg-card shadow-none ring-0">
          <CardContent className="space-y-4 py-10">
            <h1 className="font-heading text-2xl font-normal text-foreground">
              No project review yet
            </h1>
            <p className="text-sm text-muted-foreground">
              Start by pasting a client request or loading one of the sample projects on the input screen.
            </p>
            <Button
              type="button"
              onClick={() => setActiveScreen('input')}
              className="bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <ArrowLeft className="size-4" />
              Go to Client Request Input
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Integration: Member 2's panels use the shared shape (Item/Question).
  const project = reviewToProject(review)

  const selectedRequirement =
    review.requirements.find((r) => r.id === selectedRequirementId) ?? null

  const handleStartEditRequest = () => {
    setRequestDraft(review.originalRequest)
    setEditingRequest(true)
  }

  const handleCancelEditRequest = () => {
    setRequestDraft(review.originalRequest)
    setEditingRequest(false)
  }

  const handleSaveAndReanalyse = async () => {
    const ok = await analyzeRequest(requestDraft, review.projectType)
    if (ok) {
      toast.success('Request updated and re-analysed.')
    } else {
      toast.error('Re-analysis did not complete. Previous review preserved.')
    }
  }

  const handleEnableRequirementEditing = () => {
    setRequirementsDraft(review.requirements.map((item) => ({ ...item })))
    setEditingRequirements(true)
  }

  const handleCancelRequirementEditing = () => {
    setRequirementsDraft(review.requirements)
    setEditingRequirements(false)
    toast.info('Unsaved requirement edits discarded.')
  }

  const handleDraftFieldChange = (
    id: string,
    patch: Partial<RequirementItem>
  ) => {
    setHasUnsavedChanges(true)
    setRequirementsDraft((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const nextStatus = patch.status ?? item.status
        return {
          ...item,
          ...patch,
          // Missing requirements must never display fabricated quotations
          supportingQuote: nextStatus === 'missing' ? null : item.supportingQuote,
          isManuallyEdited: true,
          editedAt: new Date().toISOString(),
        }
      })
    )
  }

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    setHasUnsavedChanges(true)
    setRequirementsDraft((prev) => prev.filter((item) => item.id !== deleteTarget.id))
    toast.success(`Removed "${deleteTarget.title}" from draft. Save changes to apply.`)
    setDeleteTarget(null)
  }

  const handleSaveRequirementChanges = () => {
    const hasBlankTitle = requirementsDraft.some((r) => r.title.trim().length === 0)
    if (hasBlankTitle) {
      toast.error('Every requirement must have a title before saving.')
      return
    }
    saveRequirementsEdits(requirementsDraft)
    toast.success('Requirement changes saved locally (no AI call triggered).')
  }

  const activeRequirements = isEditingRequirements
    ? requirementsDraft
    : review.requirements

  const requestOverLimit = requestDraft.length > MAX_REQUEST_LENGTH
  const requestEmpty = requestDraft.trim().length === 0

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="border-border bg-surface-input text-xs font-medium text-foreground"
            >
              {PROJECT_TYPE_LABELS[review.projectType]}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Analysed {new Date(review.analyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <h1 className="font-heading text-3xl font-normal tracking-tight text-foreground">
            Project Review
          </h1>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setActiveScreen('input')}
          className="w-fit border-border bg-surface-input"
        >
          <ArrowLeft className="size-3.5" />
          New / Edit Input Screen
        </Button>
      </div>

      {/* Simulated mode notice */}
      {review.isSimulated && (
        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-status-unclear-bg/60 px-3.5 py-2.5 text-xs text-status-unclear-fg">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>{review.simulationNotice}</span>
        </div>
      )}

      {/* Analysis error banner when reanalysing */}
      {analysisError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-status-missing-bg px-3.5 py-2.5 text-sm text-status-missing-fg"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{analysisError.message}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleSaveAndReanalyse}
            disabled={isAnalyzing || isOffline}
            className="border-destructive/30 bg-surface-input text-status-missing-fg"
          >
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main left column: Original Request + Requirements */}
        <div className="space-y-6 lg:col-span-7">
          {/* Original Client Request */}
          <Card className="border border-border bg-card shadow-none ring-0">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-heading text-xl font-normal text-foreground">
                  Original Client Request
                </CardTitle>
                {!isEditingRequest && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStartEditRequest}
                    className="border-border bg-surface-input"
                  >
                    <Edit3 className="size-3.5" />
                    Edit Request
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {isEditingRequest ? (
                <div className="space-y-3">
                  <Textarea
                    value={requestDraft}
                    onChange={(e) => setRequestDraft(e.target.value)}
                    rows={7}
                    disabled={isAnalyzing}
                    className="min-h-40 resize-y border-border bg-surface-input text-sm leading-relaxed focus-visible:border-primary focus-visible:ring-primary/20"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-xs tabular-nums ${
                        requestOverLimit ? 'font-medium text-destructive' : 'text-muted-foreground'
                      }`}
                    >
                      {requestDraft.length.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isAnalyzing}
                        onClick={handleCancelEditRequest}
                      >
                        <X className="size-3.5" />
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isAnalyzing || requestEmpty || requestOverLimit}
                        onClick={handleSaveAndReanalyse}
                        className="bg-primary text-primary-foreground hover:bg-primary-hover"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            Re-analysing...
                          </>
                        ) : (
                          <>
                            <RotateCcw className="size-3.5" />
                            Save & Reanalyse
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <RequestHighlight
                    originalRequest={review.originalRequest}
                    selectedRequirement={selectedRequirement}
                    onClearSelection={() => selectRequirement(null)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Click any requirement or quotation below to highlight its source phrase above.
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* Requirements Review */}
          <Card className="border border-border bg-card shadow-none ring-0">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="font-heading text-xl font-normal text-foreground">
                    Requirements Review
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {isEditingRequirements
                      ? 'Edit mode active — original client quotes remain locked and unchanged.'
                      : 'Read-only by default. Enable editing to adjust requirement details.'}
                  </p>
                </div>

                {!isEditingRequirements ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleEnableRequirementEditing}
                    className="border-border bg-surface-input"
                  >
                    <Edit3 className="size-3.5" />
                    Enable Editing
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCancelRequirementEditing}
                    >
                      <X className="size-3.5" />
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveRequirementChanges}
                      className="bg-primary text-primary-foreground hover:bg-primary-hover"
                    >
                      <Save className="size-3.5" />
                      Save Changes
                    </Button>
                  </div>
                )}
              </div>

              {isEditingRequirements && hasUnsavedChanges && (
                <div className="mt-2 rounded-md border border-status-unclear-fg/20 bg-status-unclear-bg px-3 py-1.5 text-xs font-medium text-status-unclear-fg">
                  You have unsaved requirement changes.
                </div>
              )}
            </CardHeader>

            <CardContent className="space-y-6 pt-2">
              {STATUS_GROUP_META.map((group) => {
                const items = activeRequirements.filter(
                  (r) => r.status === group.status
                )
                const GroupIcon = group.icon

                return (
                  <section key={group.status} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-1.5">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={`gap-1 text-xs font-medium ${group.badgeClass}`}
                        >
                          <GroupIcon className="size-3.5" />
                          {group.heading}
                        </Badge>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          ({items.length})
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {group.description}
                      </span>
                    </div>

                    {items.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
                        No requirements in this category.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {items.map((req) => {
                          const isSelected = selectedRequirementId === req.id
                          return (
                            <div
                              key={req.id}
                              onClick={() => {
                                if (!isEditingRequirements) {
                                  selectRequirement(req.id)
                                }
                              }}
                              onKeyDown={(e) => {
                                if (
                                  !isEditingRequirements &&
                                  (e.key === 'Enter' || e.key === ' ')
                                ) {
                                  e.preventDefault()
                                  selectRequirement(req.id)
                                }
                              }}
                              role={isEditingRequirements ? undefined : 'button'}
                              tabIndex={isEditingRequirements ? undefined : 0}
                              aria-pressed={isEditingRequirements ? undefined : isSelected}
                              className={`rounded-lg border bg-surface-input p-3.5 transition-colors ${
                                isEditingRequirements
                                  ? 'border-border'
                                  : isSelected
                                    ? 'cursor-pointer border-primary ring-1 ring-primary/40'
                                    : 'cursor-pointer border-border hover:border-primary/50'
                              }`}
                            >
                              {isEditingRequirements ? (
                                <div className="space-y-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                                      <Input
                                        value={req.title}
                                        onChange={(e) =>
                                          handleDraftFieldChange(req.id, {
                                            title: e.target.value,
                                          })
                                        }
                                        aria-label="Requirement title"
                                        placeholder="Requirement title"
                                        className="border-border bg-background/50 text-sm font-medium"
                                      />
                                      <Input
                                        value={req.category}
                                        onChange={(e) =>
                                          handleDraftFieldChange(req.id, {
                                            category: e.target.value,
                                          })
                                        }
                                        aria-label="Requirement category"
                                        placeholder="Category"
                                        className="border-border bg-background/50 text-sm"
                                      />
                                    </div>

                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      onClick={() => setDeleteTarget(req)}
                                      aria-label={`Delete ${req.title}`}
                                      className="text-destructive hover:bg-status-missing-bg hover:text-destructive"
                                    >
                                      <Trash2 className="size-4" />
                                    </Button>
                                  </div>

                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    <Select
                                      value={req.status}
                                      onValueChange={(value) =>
                                        handleDraftFieldChange(req.id, {
                                          status: value as RequirementStatus,
                                        })
                                      }
                                    >
                                      <SelectTrigger
                                        aria-label="Requirement status"
                                        className="h-8 border-border bg-background/50 text-xs"
                                      >
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="confirmed">Confirmed</SelectItem>
                                        <SelectItem value="unclear">Unclear</SelectItem>
                                        <SelectItem value="missing">Missing</SelectItem>
                                      </SelectContent>
                                    </Select>

                                    <Select
                                      value={req.importance}
                                      onValueChange={(value) =>
                                        handleDraftFieldChange(req.id, {
                                          importance: value as RequirementImportance,
                                        })
                                      }
                                    >
                                      <SelectTrigger
                                        aria-label="Requirement importance"
                                        className="h-8 border-border bg-background/50 text-xs"
                                      >
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="high">High importance</SelectItem>
                                        <SelectItem value="medium">Medium importance</SelectItem>
                                        <SelectItem value="low">Low importance</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <Textarea
                                    value={req.value}
                                    onChange={(e) =>
                                      handleDraftFieldChange(req.id, {
                                        value: e.target.value,
                                      })
                                    }
                                    rows={2}
                                    aria-label="Requirement details"
                                    className="min-h-14 border-border bg-background/50 text-sm"
                                  />

                                  {req.supportingQuote && (
                                    <div className="flex items-start gap-1.5 rounded bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground">
                                      <Quote className="mt-0.5 size-3 shrink-0" />
                                      <span>
                                        Original quote (locked): &ldquo;{req.supportingQuote}&rdquo;
                                      </span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <h3 className="text-sm font-semibold text-foreground">
                                        {req.title}
                                      </h3>
                                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                        <Badge
                                          variant="outline"
                                          className={`h-5 text-[11px] capitalize ${group.badgeClass}`}
                                        >
                                          {req.status}
                                        </Badge>
                                        <Badge
                                          variant="outline"
                                          className="h-5 border-border bg-background text-[11px] text-muted-foreground"
                                        >
                                          {req.category}
                                        </Badge>
                                        <Badge
                                          variant="outline"
                                          className="h-5 border-border bg-background text-[11px] capitalize text-muted-foreground"
                                        >
                                          {req.importance} priority
                                        </Badge>
                                        {req.isManuallyEdited && (
                                          <Badge
                                            variant="outline"
                                            className="h-5 border-primary/30 bg-primary/10 text-[11px] text-primary"
                                          >
                                            Manually edited
                                          </Badge>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <p className="text-sm leading-relaxed text-foreground/90">
                                    {req.value}
                                  </p>

                                  {req.status !== 'missing' && req.supportingQuote ? (
                                    <div className="flex items-start gap-1.5 rounded-md border border-border/80 bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground">
                                      <Quote className="mt-0.5 size-3 shrink-0 text-primary" />
                                      <span className="italic">
                                        &ldquo;{req.supportingQuote}&rdquo;
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="text-xs text-muted-foreground italic">
                                      No client evidence — decision needed.
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </section>
                )
              })}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Member 2 & Member 3 Integration Modules */}
        <div className="space-y-6 lg:col-span-5">
          <ReadinessBadge items={project.items} />
          <ReviewNotes review={review} />
          <QuestionsPanel
            key={review.id}
            items={project.items}
            questions={project.questions}
            followUpIds={review.questions.filter((q) => q.isFollowUp).map((q) => q.id)}
            onSaveAnswers={saveAnswersAndReview}
          />
          <BriefPanel review={review} />
          <ChecklistPanel deliverables={review.deliverables} />
          <ProofPackPanel review={review} />
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete requirement?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove &ldquo;{deleteTarget?.title}&rdquo; from this review? You can still cancel editing before saving changes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Keep requirement
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
            >
              Delete requirement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
