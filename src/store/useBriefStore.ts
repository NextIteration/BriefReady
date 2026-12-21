import { create } from 'zustand'
import { runSimulatedAnalysis } from '@/data/mockSamples'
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
  resetToNewProject: () => void
}

export const useBriefStore = create<BriefState>((set, get) => ({
  activeScreen: 'input',
  draftRequest: '',
  draftProjectType: 'website',
  isAnalyzing: false,
  analysisError: null,
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  review: null,
  selectedRequirementId: null,
  isEditingRequest: false,
  isEditingRequirements: false,
  hasUnsavedChanges: false,

  setActiveScreen: (screen) => set({ activeScreen: screen }),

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
      const result = await runSimulatedAnalysis(trimmed, projectType)
      set({
        review: result,
        activeScreen: 'review',
        isAnalyzing: false,
        selectedRequirementId: null,
        isEditingRequest: false,
        isEditingRequirements: false,
        hasUnsavedChanges: false,
      })
      return true
    } catch {
      set({
        isAnalyzing: false,
        analysisError: {
          type: 'analysis',
          message:
            'Analysis failed. Your input and any previous review have been preserved.',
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

  resetToNewProject: () =>
    set({
      activeScreen: 'input',
      selectedRequirementId: null,
      isEditingRequest: false,
      isEditingRequirements: false,
      hasUnsavedChanges: false,
      analysisError: null,
    }),
}))
