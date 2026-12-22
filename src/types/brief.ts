/**
 * Temporary UI-only data contract for Round 2 MVP.
 * Designed to align with Member 3's shared types.ts once available.
 */

export type ProjectType = 'website' | 'mobile_app' | 'logo_branding' | 'other'

export type RequirementStatus = 'confirmed' | 'unclear' | 'missing'

export type RequirementImportance = 'high' | 'medium' | 'low'

export interface QuoteOffset {
  start: number
  end: number
}

export interface RequirementItem {
  id: string
  title: string
  category: string
  status: RequirementStatus
  importance: RequirementImportance
  value: string
  /**
   * Verbatim phrase from the client request.
   * Must be null for `missing` requirements — never fabricated.
   */
  supportingQuote: string | null
  quoteOffset?: QuoteOffset | null
  isManuallyEdited?: boolean
  editedAt?: string
}

export interface ClarificationQuestion {
  id: string
  question: string
  priority: RequirementImportance
  relatedRequirementId?: string
  answer: string
  /** Integration: why the question matters (from the AI). */
  why?: string
  /** Integration: up to 3 "possible meanings, not facts" offered as choices. */
  options?: string[]
  /** Integration: true when this question appeared only after the client's answers. */
  isFollowUp?: boolean
}

/** Integration: a word the client used that can mean several things. */
export interface VagueTermNote {
  term: string
  quote: string
}

/** Integration: something that changed after the client's answers were added. */
export interface ChangeNote {
  kind: 'conflict' | 'kept_edit'
  title: string
  message: string
}

/** Integration: one question the client has answered. */
export interface ClientAnswer {
  question: string
  answer: string
}

export interface DeliverableItem {
  id: string
  title: string
  status: 'confirmed' | 'unresolved'
  note?: string
}

export type ReadinessLevel = 'ready' | 'needs_clarification' | 'not_ready'

export interface ReadinessSummary {
  level: ReadinessLevel
  label: string
  confirmedCount: number
  unclearCount: number
  missingCount: number
  feedback: string
}

export interface ProjectReview {
  id: string
  projectType: ProjectType
  originalRequest: string
  analyzedAt: string
  isSimulated: boolean
  simulationNotice: string
  requirements: RequirementItem[]
  questions: ClarificationQuestion[]
  deliverables: DeliverableItem[]
  /** Integration (optional, so older saved projects still open). */
  vagueTerms?: VagueTermNote[]
  clientAnswers?: ClientAnswer[]
  changeNotes?: ChangeNote[]
}

export type AppScreen = 'input' | 'review'

export interface ExampleRequestPreset {
  id: 'english' | 'manglish' | 'hinglish'
  label: string
  languageLabel: string
  projectType: ProjectType
  requestText: string
}

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: 'Website',
  mobile_app: 'Mobile application',
  logo_branding: 'Logo / branding',
  other: 'Other',
}

export const MAX_REQUEST_LENGTH = 5000
