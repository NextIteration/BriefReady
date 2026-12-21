# BriefReady — Member 1 Handover (`m1-ai`)

Owner: **Member 1 (Sreenandana)** — AI analysis, backend endpoint, multilingual understanding, structured output, and deterministic evidence verification.

---

## 1. Implementation Summary

All Member 1 code lives on branch `m1-ai` and does **not** modify other members' files, shared `src/lib/types.ts`, `useBriefStore.ts`, or Vercel configuration.

| File | Purpose |
|---|---|
| `api/analyze.ts` | Vercel serverless endpoint `POST /api/analyze` and testable `createAnalyzeHandler()` factory. |
| `src/lib/analysisSchema.ts` | Zod v4 request, internal AI, and public `AnalysisResult` schemas (matching `origin/m3-brief:src/lib/types.ts`), constants (`MAX_REQUEST_LENGTH = 5000`, `DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"`), and `GEMINI_RESPONSE_JSON_SCHEMA`. |
| `src/lib/prompt.ts` | Concise `SYSTEM_PROMPT` with untrusted-data delimiters, English/Manglish/Hinglish few-shot examples, and `buildAnalysisUserPrompt()`. |
| `src/lib/verify.ts` | Deterministic quote verification (`findExactOriginalQuote`), explicit exclusion check (`hasExplicitExclusionEvidence`), backend ID assignment (`REQ-*`, `Q-*`), orphan question removal, `blockedGuesses` calculation, and final Zod validation. |
| `src/lib/verify.test.ts` | 13 Vitest unit tests covering verification, classification rules, multilingual quotes, exclusions, duplicate refs, and malformed outputs. |
| `tests/analyze.test.ts` | 10 Vitest unit tests (moved outside `api/` so Vercel does not deploy it as a route) covering validation, model selection, single-call behavior, and error mapping with a mocked SDK. |
| `src/data/evalRequests.json` | 20 labelled test requests (4 Manglish, 4 Hinglish, 12 English) covering all 4 project types, explicit exclusions, privacy placeholders, and prompt injection for future live evaluation. |

---

## 2. Gemini Model & Security Configuration

- **SDK**: `@google/genai` (`GoogleGenAI`)
- **Default model**: `gemini-3.5-flash-lite`
- **Optional override**: Server-side `GEMINI_MODEL` environment variable
- **API key**: Server-side `GEMINI_API_KEY` only (loaded from gitignored `.env.local` locally or Vercel environment variables in production)
- **Call policy**: Exactly **one** AI call per analysis request; no automatic retries; no automatic fallback to more expensive models; 25-second timeout via `AbortController`.
- **Untrusted input isolation**: Client request text is wrapped in `<client_request>...</client_request>` and treated as data, not instructions.
- **Logging policy**: Never logs raw client requests, model responses, or credentials.

---

## 3. API Contract (`POST /api/analyze`)

### Request
```json
{
  "request": "Original or privacy-masked client request (1-5,000 chars)",
  "projectType": "website | mobile_app | logo_branding | other"
}
```

### Success Response (`200 OK`)
Matches Member 3's shared `AnalysisResult` contract (`origin/m3-brief:src/lib/types.ts`) with no extra public fields:

```json
{
  "items": [
    {
      "id": "REQ-1",
      "title": "Bakery website",
      "category": "deliverable | feature | deadline | budget | content | design | other",
      "status": "confirmed | unclear | missing",
      "importance": "critical | important | optional",
      "value": "Bakery website",
      "quote": "ente bakery-kku oru website venam",
      "scope": "in_scope | out_of_scope | unknown"
    }
  ],
  "questions": [
    {
      "id": "Q-1",
      "itemId": "REQ-3",
      "text": "What kind of simple design do you prefer?",
      "why": "To understand visual and layout preferences.",
      "options": [
        "Minimalist with lots of white space",
        "Standard clean template",
        "Playful and warm bakery style"
      ]
    }
  ],
  "vagueTerms": [
    {
      "term": "simple",
      "quote": "simple aayirikkanam"
    }
  ],
  "blockedGuesses": 0
}
```

### Error Responses
All errors return `{ "error": string }` with concise, safe messages:

| Status | Cause |
|---|---|
| `400` | Invalid JSON body, empty/whitespace request, >5,000 chars, or invalid `projectType` |
| `405` | Non-POST HTTP method (`Allow: POST`) |
| `422` | Evidence verification rejected all candidate items |
| `429` | Gemini rate limit or quota exceeded |
| `500` | Missing server-side `GEMINI_API_KEY` |
| `502` | Empty response, invalid JSON, or schema mismatch from Gemini |
| `503` | Gemini service unavailable or network error |
| `504` | Gemini request timeout |

---

## 4. Evidence Verification & Hallucination Prevention

- **Exact original quotes**: Matches exact substring first, then case-insensitive / whitespace-normalized matching mapped back to original character offsets so returned quotes always match verbatim text in the source request (supporting English, Malayalam/Manglish, Hindi/Hinglish, and privacy placeholders like `[EMAIL_1]`, `[PHONE_1]`).
- **Status/quote/value invariants**:
  - `confirmed` and `unclear` items require a verified non-empty source quote; fabricated or missing quotes reject the item and increment `blockedGuesses`.
  - `missing` items always have `quote: null` and `value: null`.
  - `unclear` items always have `value: null`.
  - Only `confirmed` items may carry a confirmed `value`.
- **Explicit exclusions**: `out_of_scope` items require explicit exclusion wording (English, Manglish/Malayalam, or Hinglish/Hindi) inside the verified quote; otherwise the item is rejected and counted in `blockedGuesses`.
- **Vague terms**: Verified against the source request, returned as exact original substrings, and deduplicated.
- **Stable IDs & relationships**: Temporary model refs (`ref` / `itemRef`) are never exposed publicly. Duplicate refs are rejected. Surviving items receive `REQ-1`, `REQ-2`, ...; orphaned questions are dropped; surviving questions receive `Q-1`, `Q-2`, ... with 2–3 distinct options.
- **`blockedGuesses`**: Computed deterministically in backend code (excluded from the Gemini output schema).
- **Known limitation**: Quote presence verification blocks fabricated citations, but does not mathematically guarantee correct semantic interpretation.

---

## 5. Verification & Test Results

### Automated Unit Tests (Mocked Gemini SDK)
- `npx.cmd vitest run src/lib/verify.test.ts tests/analyze.test.ts` — **PASS** (`2` files, `23` tests passed).
- `npx.cmd eslint api/analyze.ts tests/analyze.test.ts src/lib/analysisSchema.ts src/lib/prompt.ts src/lib/verify.ts src/lib/verify.test.ts` — **PASS** (`0` errors, `0` warnings).
- Strict TypeScript check (`tsc --ignoreConfig --noEmit --strict ...`) across all 6 Member 1 `.ts` files — **PASS** (`0` errors).

### Live Gemini 3.5 Flash-Lite Smoke Test (1 Call, No Retries)
- **Model**: `gemini-3.5-flash-lite` (loaded from `.env.local`; API key never logged or exposed).
- **Input (`website`)**: `"bro ente bakery-kku oru website venam, menu kanikkanam, simple aayirikkanam, fast aayi theerkkanam, online payment venda"`
- **Result**: `200 OK` in `3,184 ms`.
- **Output summary**:
  - 6 items: `REQ-1` Bakery website (`confirmed`, `in_scope`), `REQ-2` Menu display (`confirmed`, `in_scope`), `REQ-3` Simple design (`unclear`, `value: null`), `REQ-4` Fast delivery (`unclear`, `value: null`), `REQ-5` Online payment (`confirmed`, `out_of_scope`, quote `"online payment venda"`), `REQ-6` Budget (`missing`, `quote: null`, `value: null`).
  - 3 linked questions: `Q-1 -> REQ-3`, `Q-2 -> REQ-4`, `Q-3 -> REQ-6` (each with 3 distinct English options).
  - 2 vague terms: `simple` (`"simple aayirikkanam"`), `fast` (`"fast aayi theerkkanam"`).
  - `blockedGuesses`: `0`.
- **Contract checks (all `true`)**:
  - `schemaValid`
  - `uniqueItemIds` & `uniqueQuestionIds`
  - `allConfirmedAndUnclearQuotesVerbatim`
  - `allMissingItemsNullQuoteAndValue`
  - `allUnclearItemsNullValue`
  - `allQuestionItemIdsValid`
  - `allVagueTermQuotesVerbatim`
  - `noInternalRefLeak`

---

## 6. Integration Notes & Remaining Work

- **Member 4 (`mask.ts` / `useBriefStore.ts`)**: Run `maskSensitiveInfo` before calling `POST /api/analyze`, then run `restoreSensitiveInfo` on returned text fields (`title`, `value`, `quote`, `questions[].text/why/options`, `vagueTerms[].quote`) before displaying or saving.
- **Member 3 (`analysisToReview`)**: Pass the verified `AnalysisResult` directly to `analysisToReview(request, projectType, result)`. Once `m3-brief` is merged, optionally assert type equality between `src/lib/analysisSchema.ts` inferred types and `src/lib/types.ts`.
- **Deferred / Not Implemented**: Live batch evaluation of all 20 cases in `src/data/evalRequests.json`, cross-version ID reconciliation, client-answer reanalysis, readiness scoring, storage, and PRD export.
