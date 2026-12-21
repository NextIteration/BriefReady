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
  /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}(?!\w)/g

/**
 * Best-effort local privacy masking for common email addresses and phone numbers
 * before sending client requests to an external analysis endpoint.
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

  const maskedText = withMaskedEmails.replace(PHONE_REGEX, (match) => {
    const digitsOnly = match.replace(/\D/g, '')
    if (digitsOnly.length < 8 || digitsOnly.length > 15) {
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
