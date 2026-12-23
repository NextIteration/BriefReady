import { TO_BE_CONFIRMED } from '@/lib/adapters'
import type { RequirementItem } from '@/types/brief'

export type RequirementFieldErrors = {
  title?: string
  value?: string
}

export type RequirementValidationErrors = Record<string, RequirementFieldErrors>

export function validateRequirementDrafts(
  drafts: readonly RequirementItem[],
): RequirementValidationErrors {
  const errors: RequirementValidationErrors = {}

  for (const req of drafts) {
    const fieldErrors: RequirementFieldErrors = {}

    if (req.title.trim().length === 0) {
      fieldErrors.title = 'Title cannot be empty.'
    }

    if (req.status === 'confirmed') {
      const trimmedValue = req.value.trim()
      if (trimmedValue.length === 0 || trimmedValue.toLowerCase() === TO_BE_CONFIRMED.toLowerCase()) {
        fieldErrors.value = 'Confirmed requirements need a meaningful value.'
      }
    }

    if (fieldErrors.title || fieldErrors.value) {
      errors[req.id] = fieldErrors
    }
  }

  return errors
}

export function normalizeRequirementDrafts(
  drafts: readonly RequirementItem[],
): RequirementItem[] {
  return drafts.map((req) => {
    const trimmedValue = req.value.trim()
    return {
      ...req,
      title: req.title.trim(),
      category: req.category.trim() || req.category,
      value:
        req.status === 'confirmed'
          ? trimmedValue
          : trimmedValue || TO_BE_CONFIRMED,
      supportingQuote: req.status === 'missing' ? null : req.supportingQuote,
    }
  })
}
