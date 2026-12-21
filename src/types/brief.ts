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
