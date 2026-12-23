import { useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Info,
  Quote,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { AnalysisProgress } from '@/components/AnalysisProgress'
import { RequestHighlight } from '@/components/RequestHighlight'
import { BriefPanel } from '@/components/integrations/BriefPanel'
import { ChecklistPanel } from '@/components/integrations/ChecklistPanel'
import { ProofPackPanel } from '@/components/integrations/ProofPackPanel'
import { ReviewNotes } from '@/components/integrations/ReviewNotes'
import { ReviewSection } from '@/components/ReviewSection'
import { QuestionsPanel } from '@/components/QuestionsPanel'
import { ReadinessBadge } from '@/components/ReadinessBadge'
import { reviewToProject } from '@/lib/adapters'
import { buildBrief, makeChecklistRows } from '@/lib/brief'
import { detectProjectType } from '@/lib/detectProjectType'
import { useChecklistTicks } from '@/lib/persist'
import { getPendingQuestions } from '@/lib/questions'
import { getReadiness } from '@/lib/readiness'
import {
  normalizeRequirementDrafts,
  validateRequirementDrafts,
} from '@/lib/requirementValidation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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

const IMPORTANCE_LABELS: Record<RequirementImportance, string> = {
  high: 'Critical',
  medium: 'Important',
  low: 'Optional',
}

const SECTION_KEYS = ['request', 'requirements', 'readiness', 'questions', 'brief', 'checklist'] as const
type SectionKey = (typeof SECTION_KEYS)[number]

const DEFAULT_OPEN: Record<SectionKey, boolean> = {
  request: false,
  requirements: true,
  readiness: true,
  questions: false,
  brief: false,
  checklist: false,
}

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
  const [showEditErrors, setShowEditErrors] = useState(false)
  const [openSections, setOpenSections] = useState(DEFAULT_OPEN)
  const ticksOwner = useChecklistTicks((s) => s.reviewId)
  const ticksDone = useChecklistTicks((s) => s.done)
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

  // One-line summaries for the section headers.
  const readiness = getReadiness(project.items)
  const pendingCount = getPendingQuestions(project.items, project.questions).length
  const brief = buildBrief(project)
  const toConfirmCount =
    brief.toConfirm.length + brief.keyFacts.filter((fact) => !fact.confirmed).length
  const tickable = makeChecklistRows(
    review.deliverables.map((d) => ({
      id: d.id,
      title: d.title,
      confirmed: d.status === 'confirmed',
    })),
    ticksOwner === review.id ? ticksDone : []
  ).filter((row) => row.confirmed)
  const changeCount = review.changeNotes?.length ?? 0
  const blockerCount = readiness.blockers.length

  const allOpen = SECTION_KEYS.every((key) => openSections[key])
  const toggleSection = (key: SectionKey) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  const toggleAll = () =>
    setOpenSections(
      Object.fromEntries(SECTION_KEYS.map((key) => [key, !allOpen])) as Record<SectionKey, boolean>
    )

  // Picking a requirement opens the request, so its highlighted quote can be seen.
  const handleSelectRequirement = (req: RequirementItem) => {
    selectRequirement(req.id)
    if (req.status !== 'missing' && req.supportingQuote) {
      setOpenSections((prev) => ({ ...prev, request: true }))
    }
  }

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
    const ok = await analyzeRequest(requestDraft, detectProjectType(requestDraft))
    if (ok) {
      toast.success('Request updated and re-analysed.')
    } else {
      toast.error('Re-analysis did not complete. Previous review preserved.')
    }
  }

  const handleEnableRequirementEditing = () => {
    setRequirementsDraft(review.requirements.map((item) => ({ ...item })))
    setShowEditErrors(false)
    setEditingRequirements(true)
  }

  const handleCancelRequirementEditing = () => {
    setRequirementsDraft(review.requirements)
    setShowEditErrors(false)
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

  const validationErrors =
    isEditingRequirements && showEditErrors
      ? validateRequirementDrafts(requirementsDraft)
      : {}

  const handleSaveRequirementChanges = () => {
    const errors = validateRequirementDrafts(requirementsDraft)
    if (Object.keys(errors).length > 0) {
      setShowEditErrors(true)
      toast.error('Please fix the highlighted fields before saving.')
      return
    }
    setShowEditErrors(false)
    saveRequirementsEdits(normalizeRequirementDrafts(requirementsDraft))
    toast.success('Requirement changes saved locally (no AI call triggered).')
  }

  const activeRequirements = isEditingRequirements
    ? requirementsDraft
    : review.requirements

  const requestOverLimit = requestDraft.length > MAX_REQUEST_LENGTH
  const requestEmpty = requestDraft.trim().length === 0

  return (
    <div className="space-y-3.5">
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
          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-foreground">
            Project review
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
          <Button type="button" variant="outline" size="sm" onClick={toggleAll} className="border-border bg-surface-input">
            {allOpen ? 'Collapse all' : 'Expand all'}
          </Button>
        </div>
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

          {/* Retry from the error banner while the request section is closed */}
          <AnalysisProgress active={isAnalyzing && isEditingRequest && !openSections.request} />

          {/* Original Client Request */}
          <ReviewSection
            title="Original request"
            summary={`${review.originalRequest.length.toLocaleString()} characters`}
            open={openSections.request}
            onToggle={() => toggleSection('request')}
          >
            <div className="space-y-3">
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
                          'Re-analysing...'
                        ) : (
                          <>
                            <RotateCcw className="size-3.5" />
                            Save & Reanalyse
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  <AnalysisProgress active={isAnalyzing && openSections.request} />
                </div>
              ) : (
                <>
                  <RequestHighlight
                    originalRequest={review.originalRequest}
                    requirements={review.requirements}
                    selectedRequirement={selectedRequirement}
                    onClearSelection={() => selectRequirement(null)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                      Solid line: Confirmed. Dashed line: Unclear. Select a requirement to find its words here.
                    </p>
                    <Button type="button" variant="edit" size="sm" onClick={handleStartEditRequest}>
                      <Edit3 className="size-3.5" />
                      Edit Request
                    </Button>
                  </div>
                </>
              )}
            </div>
          </ReviewSection>

          {/* Requirements Review */}
          <ReviewSection
            title="Requirements"
            summary={`${readiness.counts.confirmed} confirmed, ${readiness.counts.unclear} unclear, ${readiness.counts.missing} missing${
              changeCount > 0 ? ` · ${changeCount} to check` : ''
            }`}
            open={openSections.requirements}
            onToggle={() => toggleSection('requirements')}
          >
            <ReviewNotes review={review} show="changes" />
            <div className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {isEditingRequirements
                      ? 'Edit mode active — original client quotes remain locked and unchanged.'
                      : 'Read-only by default. Enable editing to adjust requirement details.'}
                  </p>
                </div>

                {!isEditingRequirements ? (
                  <Button
                    type="button"
                    variant="edit"
                    size="sm"
                    onClick={handleEnableRequirementEditing}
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
            </div>

            <div className="space-y-6">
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
                      <div className="space-y-1.5">
                        {items.map((req) => {
                          const isSelected = selectedRequirementId === req.id
                          return (
                            <div
                              key={req.id}
                              onClick={() => {
                                if (!isEditingRequirements) {
                                  handleSelectRequirement(req)
                                }
                              }}
                              onKeyDown={(e) => {
                                if (
                                  !isEditingRequirements &&
                                  (e.key === 'Enter' || e.key === ' ')
                                ) {
                                  e.preventDefault()
                                  handleSelectRequirement(req)
                                }
                              }}
                              role={isEditingRequirements ? undefined : 'button'}
                              tabIndex={isEditingRequirements ? undefined : 0}
                              aria-pressed={isEditingRequirements ? undefined : isSelected}
                              className={`rounded-lg border px-3 py-2.5 transition-colors ${
                                isEditingRequirements
                                  ? 'border-border bg-surface-input'
                                  : isSelected
                                    ? 'cursor-pointer border-primary bg-primary/5'
                                    : 'cursor-pointer border-transparent bg-surface-input hover:border-primary/50'
                              }`}
                            >
                              {isEditingRequirements ? (
                                <div className="space-y-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                                      <div className="space-y-1">
                                        <Input
                                          value={req.title}
                                          onChange={(e) =>
                                            handleDraftFieldChange(req.id, {
                                              title: e.target.value,
                                            })
                                          }
                                          aria-label="Requirement title"
                                          aria-invalid={Boolean(validationErrors[req.id]?.title)}
                                          placeholder="Requirement title"
                                          className={`border-border bg-background/50 text-sm font-medium ${
                                            validationErrors[req.id]?.title ? 'border-destructive' : ''
                                          }`}
                                        />
                                        {validationErrors[req.id]?.title && (
                                          <p role="alert" className="text-xs font-medium text-destructive">
                                            {validationErrors[req.id]?.title}
                                          </p>
                                        )}
                                      </div>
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
                                      variant="danger"
                                      size="sm"
                                      onClick={() => setDeleteTarget(req)}
                                      aria-label={`Delete ${req.title}`}
                                    >
                                      <Trash2 className="size-3.5" />
                                      Delete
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
                                        <SelectItem value="high">Critical</SelectItem>
                                        <SelectItem value="medium">Important</SelectItem>
                                        <SelectItem value="low">Optional</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="space-y-1">
                                    <Textarea
                                      value={req.value}
                                      onChange={(e) =>
                                        handleDraftFieldChange(req.id, {
                                          value: e.target.value,
                                        })
                                      }
                                      rows={2}
                                      aria-label="Requirement details"
                                      aria-invalid={Boolean(validationErrors[req.id]?.value)}
                                      placeholder={
                                        req.status === 'confirmed'
                                          ? 'Enter the confirmed requirement value'
                                          : 'To be confirmed'
                                      }
                                      className={`min-h-14 border-border bg-background/50 text-sm ${
                                        validationErrors[req.id]?.value ? 'border-destructive' : ''
                                      }`}
                                    />
                                    {validationErrors[req.id]?.value && (
                                      <p role="alert" className="text-xs font-medium text-destructive">
                                        {validationErrors[req.id]?.value}
                                      </p>
                                    )}
                                  </div>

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
                                <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 sm:items-center">
                                  <div className="min-w-0">
                                    <h3 className="font-sans text-[15px] font-semibold text-foreground">
                                      {req.title}
                                    </h3>
                                    <p className="text-[13px] text-muted-foreground">
                                      {IMPORTANCE_LABELS[req.importance]} · {req.category}
                                      {req.isManuallyEdited && (
                                        <span className="font-medium text-primary-hover"> · Manually edited</span>
                                      )}
                                    </p>
                                  </div>
                                  <div className="min-w-0 text-sm">
                                    <p className="text-foreground">{req.value}</p>
                                    {req.status !== 'missing' && req.supportingQuote ? (
                                      <p className="text-muted-foreground italic">
                                        &ldquo;{req.supportingQuote}&rdquo;
                                      </p>
                                    ) : (
                                      <p className="text-muted-foreground">Not mentioned by the client</p>
                                    )}
                                  </div>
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
            </div>
          </ReviewSection>

          <ReviewSection
            title="Readiness"
            summary={
              blockerCount === 0
                ? 'Ready · no blockers'
                : `Not ready · ${blockerCount} blocker${blockerCount === 1 ? '' : 's'}`
            }
            summaryClassName={blockerCount === 0 ? 'text-status-confirmed-fg' : 'text-status-missing-fg'}
            open={openSections.readiness}
            onToggle={() => toggleSection('readiness')}
          >
            <ReadinessBadge items={project.items} />
          </ReviewSection>

          <ReviewSection
            title="Client questions"
            summary={`${pendingCount} pending`}
            open={openSections.questions}
            onToggle={() => toggleSection('questions')}
          >
            <div className="space-y-6">
              <ReviewNotes review={review} show="questions" />
              <QuestionsPanel
                key={review.id}
                items={project.items}
                questions={project.questions}
                followUpIds={review.questions.filter((q) => q.isFollowUp).map((q) => q.id)}
                onSaveAnswers={saveAnswersAndReview}
              />
            </div>
          </ReviewSection>

          <ReviewSection
            title="Project brief"
            summary={toConfirmCount === 0 ? 'All confirmed' : `${toConfirmCount} to be confirmed`}
            open={openSections.brief}
            onToggle={() => toggleSection('brief')}
          >
            <div className="space-y-6">
              <BriefPanel review={review} />
              <ProofPackPanel review={review} />
            </div>
          </ReviewSection>

          <ReviewSection
            title="Deliverables checklist"
            summary={`${tickable.filter((row) => row.done).length} of ${tickable.length} done`}
            open={openSections.checklist}
            onToggle={() => toggleSection('checklist')}
          >
            <ChecklistPanel deliverables={review.deliverables} />
          </ReviewSection>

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
