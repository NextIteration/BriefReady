import {
  AnalysisResultSchema,
  RawAnalysisSchema,
  type AnalysisResult,
  type Item,
  type Question,
  type RawAnalysis,
  type VagueTerm,
} from "./analysisSchema.js";

export class VerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VerificationError";
  }
}

/**
 * Matches a candidate quote against the original client request.
 * Returns the exact original substring from `source` so the UI can highlight it verbatim.
 *
 * Strategy:
 * 1. Exact substring match.
 * 2. Case-insensitive match returning the original-cased slice.
 * 3. Whitespace-normalized, case-insensitive match mapped back to original character offsets.
 */
export function findExactOriginalQuote(
  source: string,
  candidate: string,
): string | null {
  const trimmed = candidate.trim();
  if (!trimmed || !source) return null;

  const exactIndex = source.indexOf(trimmed);
  if (exactIndex !== -1) {
    return source.slice(exactIndex, exactIndex + trimmed.length);
  }

  const lowerSource = source.toLowerCase();
  const lowerCandidate = trimmed.toLowerCase();
  const ciIndex = lowerSource.indexOf(lowerCandidate);
  if (ciIndex !== -1) {
    return source.slice(ciIndex, ciIndex + trimmed.length);
  }

  // Build normalized source string while tracking each character's original index.
  let normSource = "";
  const indexMap: number[] = [];
  let prevWasSpace = true;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      if (!prevWasSpace) {
        normSource += " ";
        indexMap.push(i);
        prevWasSpace = true;
      }
    } else {
      normSource += ch.toLowerCase();
      indexMap.push(i);
      prevWasSpace = false;
    }
  }
  if (normSource.endsWith(" ")) {
    normSource = normSource.slice(0, -1);
    indexMap.pop();
  }

  const normCandidate = lowerCandidate.replace(/\s+/g, " ");
  const normIndex = normSource.indexOf(normCandidate);
  if (normIndex === -1) return null;

  const startOriginal = indexMap[normIndex];
  const lastMatchedNormIdx = normIndex + normCandidate.length - 1;
  const endOriginal = indexMap[lastMatchedNormIdx] + 1;

  return source.slice(startOriginal, endOriginal);
}

const EXCLUSION_PATTERNS: RegExp[] = [
  /\b(no|not|without|exclude|excluded|excluding|skip|omit|avoid|drop|never)\b/i,
  /\b(don'?t|do\s+not|won'?t|will\s+not|shouldn'?t|should\s+not|can'?t|cannot|doesn'?t|does\s+not)\b/i,
  /\b(out\s+of\s+scope|outside\s+scope|not\s+needed|not\s+required|not\s+included|won'?t\s+need)\b/i,
  // Manglish / Malayalam transliteration exclusions
  /\b(venda|vendaa|vendath|illa|illai|ozhivakk|ozhivakki|ozhivakuka)\b/i,
  // Hinglish / Hindi transliteration exclusions
  /\b(nahi|nahin|nahi\s+chahiye|nahin\s+chahiye|mat|bina|hata|chhod|zaroorat\s+nahi)\b/i,
  // Native Malayalam & Devanagari exclusion words
  /(വേണ്ട|ഇല്ല|ഒഴിവാക്ക|नहीं|नही|मत|बिना)/,
];

/**
 * Checks whether a verified source quotation contains explicit exclusion language
 * required to classify an item as `out_of_scope`.
 */
export function hasExplicitExclusionEvidence(quote: string): boolean {
  return EXCLUSION_PATTERNS.some((pattern) => pattern.test(quote));
}

function normalizeOptions(options: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const option of options) {
    const trimmed = option.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length === 3) break;
  }

  return result;
}

/**
 * Validates and verifies a raw AI response against the original request text.
 *
 * Important caveat: verifying that a quote appears in the source text prevents
 * fabricated citations, but does not mathematically guarantee that the AI
 * interpreted the quote's meaning correctly.
 */
export function verifyAnalysisResponse(
  sourceRequest: string,
  rawInput: unknown,
): AnalysisResult {
  const parsedRaw = RawAnalysisSchema.safeParse(rawInput);
  if (!parsedRaw.success) {
    throw new VerificationError("AI response did not match the expected schema.");
  }

  const raw: RawAnalysis = parsedRaw.data;
  let blockedGuesses = 0;

  const refToItemId = new Map<string, string>();
  const items: Item[] = [];

  for (const rawItem of raw.items) {
    // Prevent duplicate internal refs from creating ambiguous question links.
    if (refToItemId.has(rawItem.ref)) {
      blockedGuesses += 1;
      continue;
    }

    let verifiedQuote: string | null;
    let verifiedValue: string | null;
    let verifiedScope = rawItem.scope;

    if (rawItem.status === "missing") {
      // Missing items must never carry quotes or values.
      if (rawItem.quote !== null && rawItem.quote.trim() !== "") {
        blockedGuesses += 1;
      }
      if (rawItem.value !== null && rawItem.value.trim() !== "") {
        blockedGuesses += 1;
      }
      if (rawItem.scope === "out_of_scope") {
        blockedGuesses += 1;
        verifiedScope = "unknown";
      }
      verifiedQuote = null;
      verifiedValue = null;
    } else {
      // Confirmed and Unclear items must have a non-empty quote present in the source.
      if (!rawItem.quote || !rawItem.quote.trim()) {
        blockedGuesses += 1;
        continue;
      }

      verifiedQuote = findExactOriginalQuote(sourceRequest, rawItem.quote);
      if (!verifiedQuote) {
        blockedGuesses += 1;
        continue;
      }

      // Out-of-scope claims require explicit exclusion language in the verified quote.
      if (
        rawItem.scope === "out_of_scope" &&
        !hasExplicitExclusionEvidence(verifiedQuote)
      ) {
        blockedGuesses += 1;
        continue;
      }

      if (rawItem.status === "unclear") {
        // Unclear items must never carry confirmed values.
        if (rawItem.value !== null && rawItem.value.trim() !== "") {
          blockedGuesses += 1;
        }
        verifiedValue = null;
      } else {
        // Confirmed items may carry a trimmed non-empty value or null.
        const trimmedVal = rawItem.value?.trim() ?? "";
        verifiedValue = trimmedVal.length > 0 ? trimmedVal : null;
      }
    }

    const finalId = `REQ-${items.length + 1}`;
    refToItemId.set(rawItem.ref, finalId);

    items.push({
      id: finalId,
      title: rawItem.title.trim(),
      category: rawItem.category,
      status: rawItem.status,
      importance: rawItem.importance,
      value: verifiedValue,
      quote: verifiedQuote,
      scope: verifiedScope,
    });
  }

  if (items.length === 0) {
    throw new VerificationError(
      "No valid, evidence-backed requirements could be verified from the AI response.",
    );
  }

  const questions: Question[] = [];
  for (const rawQ of raw.questions) {
    const mappedItemId = refToItemId.get(rawQ.itemRef);
    if (!mappedItemId) {
      // Drop orphaned questions referencing rejected or unknown items.
      continue;
    }

    const options = normalizeOptions(rawQ.options);
    if (options.length < 2) {
      continue;
    }

    questions.push({
      id: `Q-${questions.length + 1}`,
      itemId: mappedItemId,
      text: rawQ.text.trim(),
      why: rawQ.why.trim(),
      options,
    });
  }

  const seenVague = new Set<string>();
  const vagueTerms: VagueTerm[] = [];
  for (const rawVague of raw.vagueTerms) {
    const verifiedQuote = findExactOriginalQuote(sourceRequest, rawVague.quote);
    if (!verifiedQuote) {
      blockedGuesses += 1;
      continue;
    }

    const term = rawVague.term.trim();
    const dedupeKey = `${term.toLowerCase()}::${verifiedQuote}`;
    if (seenVague.has(dedupeKey)) continue;
    seenVague.add(dedupeKey);

    vagueTerms.push({
      term,
      quote: verifiedQuote,
    });
  }

  const result: AnalysisResult = {
    items,
    questions,
    vagueTerms,
    blockedGuesses,
  };

  // Validate complete final output against the exact public contract.
  return AnalysisResultSchema.parse(result);
}
