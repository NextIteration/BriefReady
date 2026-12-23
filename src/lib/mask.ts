export interface MaskReplacement {
  placeholder: string
  original: string
}

export interface MaskResult {
  maskedText: string
  replacements: MaskReplacement[]
}

const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
const PHONE_REGEX =
  /(?<!\w)(?:\+\d{1,3}[\s.-]?|\d{1,3}[\s.-])?(?:\(?\d{2,5}\)?[\s.-])?\d{3,5}[\s.-]?\d{4,5}(?!\w)/g

const CURRENCY_PREFIX_REGEX = /(?:₹|\$|€|£|\b(?:rs\.?|inr|usd|eur|gbp))\s*$/i
const RANGE_CONTEXT_REGEX = /\b(?:budget|cost|price|pricing|fee|spend|between|range|around|under|approx\.?)\s*(?:is|of|:|-)?\s*$/i
const COMPACT_DATE_REGEX = /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/
const HYPHEN_RANGE_REGEX = /^\d{4,6}-\d{4,6}$/

/**
 * Best-effort local privacy masking for common email addresses and phone numbers
 * before sending client requests to an external analysis endpoint.
 * Preserves budgets, currency amounts, dates, and quantities.
 */
export function maskSensitiveInfo(text: string): MaskResult {
  const replacements: MaskReplacement[] = []
  let emailCount = 0
  let phoneCount = 0

  const withMaskedEmails = text.replace(EMAIL_REGEX, (match) => {
    emailCount += 1
    const placeholder = `[EMAIL_${emailCount}]`
    replacements.push({ placeholder, original: match })
    return placeholder
  })

  const maskedText = withMaskedEmails.replace(PHONE_REGEX, (match, offset: number, source: string) => {
    const digitsOnly = match.replace(/\D/g, '')
    if (digitsOnly.length < 8 || digitsOnly.length > 15) {
      return match
    }

    const prefix = source.slice(Math.max(0, offset - 24), offset)
    const startsWithPlus = match.startsWith('+')

    // Preserve currency amounts (e.g. "Rs. 10000000", "₹15000-25000", "$10000000").
    if (!startsWithPlus && CURRENCY_PREFIX_REGEX.test(prefix)) {
      return match
    }

    // Preserve plain hyphenated budget ranges (e.g. "budget is 10000-20000").
    if (HYPHEN_RANGE_REGEX.test(match) && RANGE_CONTEXT_REGEX.test(prefix)) {
      return match
    }

    // Preserve compact unseparated ISO dates (e.g. "20261225").
    if (/^\d{8}$/.test(match) && COMPACT_DATE_REGEX.test(match)) {
      return match
    }

    phoneCount += 1
    const placeholder = `[PHONE_${phoneCount}]`
    replacements.push({ placeholder, original: match })
    return placeholder
  })

  return { maskedText, replacements }
}

/**
 * Restores masked placeholders in text back to their original values.
 */
export function restoreSensitiveInfo(
  text: string,
  replacements: MaskReplacement[]
): string {
  let restored = text
  for (const { placeholder, original } of replacements) {
    restored = restored.split(placeholder).join(original)
  }
  return restored
}
