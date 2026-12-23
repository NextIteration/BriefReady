import { create } from 'zustand'
import {
  baseRequestOf,
  buildCombinedRequest,
  mergeAfterAnswers,
  validateAnswers,
} from '@/lib/answers'
import { syncDeliverables } from '@/lib/adapters'
import { detectProjectType } from '@/lib/detectProjectType'
import { AnalysisFailure, runAnalysis } from '@/lib/runAnalysis'
import {
  INPUT_ROUTE,
  routeForScreen,
  syncBrowserRoute,
} from '@/lib/navigation'
import {
  MAX_REQUEST_LENGTH,
  type AppScreen,
  type ProjectReview,
  type ProjectType,
  type RequirementItem,
} from '@/types/brief'

export type AnalysisErrorType = 'validation' | 'network' | 'analysis' | 'offline'

export interface AnalysisError {
  type: AnalysisErrorType
  message: string
}

interface BriefState {
  activeScreen: AppScreen
  draftRequest: string
  draftProjectType: ProjectType
  isAnalyzing: boolean
  analysisError: AnalysisError | null
  isOffline: boolean
  isRestoring: boolean
  review: ProjectReview | null
  selectedRequirementId: string | null
  isEditingRequest: boolean
  isEditingRequirements: boolean
  hasUnsavedChanges: boolean

  setActiveScreen: (screen: AppScreen) => void
  setDraftRequest: (text: string) => void
  setDraftProjectType: (type: ProjectType) => void
  setOfflineStatus: (offline: boolean) => void
  clearError: () => void
  selectRequirement: (id: string | null) => void
  setEditingRequest: (editing: boolean) => void
  setEditingRequirements: (editing: boolean) => void
  setHasUnsavedChanges: (dirty: boolean) => void

  analyzeRequest: (requestText: string, projectType: ProjectType) => Promise<boolean>
  saveRequirementsEdits: (updatedRequirements: RequirementItem[]) => void
  updateQuestionAnswers: (answersById: Record<string, string>) => void
  /** Save & Review: one AI call for the whole batch of answers, all-or-nothing. */
  saveAnswersAndReview: (
    typed: { question: string; answer: string }[]
  ) => Promise<{ ok: boolean; message: string }>
  resetToNewProject: () => void
}

export const useBriefStore = create<BriefState>((set, get) => ({
  activeScreen: 'input',
  draftRequest: '',
  draftProjectType: 'website',
  isAnalyzing: false,
  analysisError: null,
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  isRestoring: false,
  review: null,
  selectedRequirementId: null,
  isEditingRequest: false,
  isEditingRequirements: false,
  hasUnsavedChanges: false,

  setActiveScreen: (screen) =>
    set((state) => {
      syncBrowserRoute(
        routeForScreen(screen, state.review?.id ?? null),
        'push'
      )
      return { activeScreen: screen }
    }),

  setDraftRequest: (text) =>
    set((state) => ({
      draftRequest: text,
      analysisError:
        state.analysisError?.type === 'validation' ? null : state.analysisError,
    })),

  setDraftProjectType: (type) => set({ draftProjectType: type }),

  setOfflineStatus: (offline) => set({ isOffline: offline }),

  clearError: () => set({ analysisError: null }),

  selectRequirement: (id) =>
    set((state) => ({
      selectedRequirementId: state.selectedRequirementId === id ? null : id,
    })),

  setEditingRequest: (editing) => set({ isEditingRequest: editing }),

  setEditingRequirements: (editing) =>
    set({ isEditingRequirements: editing, hasUnsavedChanges: false }),

  setHasUnsavedChanges: (dirty) => set({ hasUnsavedChanges: dirty }),

  analyzeRequest: async (requestText, projectType) => {
    const state = get()
    if (state.isAnalyzing) {
      return false
    }

    const trimmed = requestText.trim()
    if (!trimmed) {
      set({
        analysisError: {
          type: 'validation',
          message: 'Please enter or select a client request before analysing.',
        },
      })
      return false
    }

    if (trimmed.length > MAX_REQUEST_LENGTH) {
      set({
        analysisError: {
          type: 'validation',
          message: `Request exceeds the ${MAX_REQUEST_LENGTH.toLocaleString()} character limit. Please shorten it before analysing.`,
        },
      })
      return false
    }

    if (state.isOffline) {
      set({
        analysisError: {
          type: 'offline',
          message:
            'You appear to be offline. Your draft and previous review are preserved — reconnect to run analysis.',
        },
      })
      return false
    }

    set({
      isAnalyzing: true,
      analysisError: null,
    })

    try {
      const result = await runAnalysis(trimmed, projectType)
      const wasOnReview = get().activeScreen === 'review'
      set({
        review: result,
        activeScreen: 'review',
        isAnalyzing: false,
        selectedRequirementId: null,
        isEditingRequest: false,
        isEditingRequirements: false,
        hasUnsavedChanges: false,
      })
      syncBrowserRoute(
        routeForScreen('review', result.id),
        wasOnReview ? 'replace' : 'push'
      )
      return true
    } catch (error) {
      const failure = error instanceof AnalysisFailure ? error : null
      set({
        isAnalyzing: false,
        analysisError: {
          type: failure?.kind === 'network' ? 'network' : 'analysis',
          message: failure
            ? `${failure.message} Your input and any previous review have been preserved.`
            : 'Analysis failed. Your input and any previous review have been preserved.',
        },
      })
      return false
    }
  },

  saveRequirementsEdits: (updatedRequirements) =>
    set((state) => {
      if (!state.review) return state
      return {
        review: {
          ...state.review,
          requirements: updatedRequirements,
          deliverables: syncDeliverables(
            state.review.deliverables,
            state.review.requirements,
            updatedRequirements
          ),
        },
        isEditingRequirements: false,
        hasUnsavedChanges: false,
      }
    }),

  updateQuestionAnswers: (answersById) =>
    set((state) => {
      if (!state.review) return state
      return {
        review: {
          ...state.review,
          questions: state.review.questions.map((q) => ({
            ...q,
            answer: answersById[q.id] ?? q.answer,
          })),
        },
      }
    }),

  saveAnswersAndReview: async (typed) => {
    const { review, isAnalyzing, isOffline } = get()
    if (!review) return { ok: false, message: 'There is no review to update.' }
    if (isAnalyzing) return { ok: false, message: 'An analysis is already running.' }

    const base = baseRequestOf(review.originalRequest)
    const earlier = review.clientAnswers ?? []

    const check = validateAnswers(typed, base, earlier)
    if (!check.ok) return { ok: false, message: check.message }

    if (isOffline) {
      return {
        ok: false,
        message: 'You appear to be offline. Nothing was changed. Reconnect and press Save & Review again.',
      }
    }

    const answers = [...earlier, ...typed.map((t) => ({ question: t.question, answer: t.answer }))]
    set({ isAnalyzing: true, analysisError: null })

    try {
      // If the type was unknown, the client's answers may now say what to make.
      const projectType =
        review.projectType === 'other'
          ? detectProjectType(answers.map((a) => a.answer).join('. '))
          : review.projectType
      const fresh = await runAnalysis(buildCombinedRequest(base, answers), projectType)
      const merged = mergeAfterAnswers(review, fresh, answers)
      set({
        review: merged,
        isAnalyzing: false,
        selectedRequirementId: null,
        isEditingRequirements: false,
        hasUnsavedChanges: false,
      })
      return {
        ok: true,
        message: 'Answers added and the review was updated in one AI call.',
      }
    } catch (error) {
      set({ isAnalyzing: false })
      const text =
        error instanceof AnalysisFailure
          ? error.message
          : 'The review could not be updated.'
      return {
        ok: false,
        message: `${text} Nothing was changed; your answers are still in the form.`,
      }
    }
  },

  resetToNewProject: () => {
    syncBrowserRoute(INPUT_ROUTE, 'push')
    set({
      activeScreen: 'input',
      selectedRequirementId: null,
      isEditingRequest: false,
      isEditingRequirements: false,
      hasUnsavedChanges: false,
      analysisError: null,
    })
  },
}))
