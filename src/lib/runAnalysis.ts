/**
 * Real analysis call with a safe fallback (integration).
 *
 * 1. Masks phone numbers and emails in the browser.
 * 2. Calls POST /api/analyze (Member 1) with the masked text.
 * 3. Checks the reply with Zod, puts the masked values back, and converts it to
 *    the review shape Arun's screens use (adapters.ts, Member 3).
 * 4. If the AI is busy or unavailable, shows a saved example, clearly labelled,
 *    but only when the request IS one of the examples. Custom text is never
 *    answered with invented results: the user gets a clear error instead.
 */

import { EXAMPLES } from "@/data/examples";
import { EXAMPLE_PRESETS, runSimulatedAnalysis } from "@/data/mockSamples";
import type { ProjectReview } from "@/types/brief";
import { analysisToReview } from "./adapters";
import { AnalysisResultSchema, MAX_REQUEST_LENGTH } from "./analysisSchema";
import { maskSensitiveInfo, restoreSensitiveInfo, type MaskReplacement } from "./mask";
import type { AnalysisResult, ProjectType } from "./types";

export type AnalysisFailureKind =
  | "busy" // 429: free-tier limit
  | "unavailable" // 5xx, timeout
  | "network" // no connection to the server
  | "rejected" // 400 / 422: the request itself was refused
  | "invalid"; // the reply did not match the contract

export class AnalysisFailure extends Error {
  readonly kind: AnalysisFailureKind;
  readonly status?: number;

  constructor(kind: AnalysisFailureKind, message: string, status?: number) {
    super(message);
    this.name = "AnalysisFailure";
    this.kind = kind;
    this.status = status;
  }
}

const TIMEOUT_MS = 30_000;

function failureFromStatus(status: number, serverMessage: string | undefined): AnalysisFailure {
  if (status === 429) {
    return new AnalysisFailure(
      "busy",
      "The AI service is busy right now (free-tier limit). Please wait a minute and try again.",
      status,
    );
  }
  if (status === 400) {
    return new AnalysisFailure(
      "rejected",
      `The request could not be analysed. Check that it is not empty or longer than ${MAX_REQUEST_LENGTH.toLocaleString()} characters.`,
      status,
    );
  }
  if (status === 422) {
    return new AnalysisFailure(
      "rejected",
      "The AI could not find any requirement it could back up with the client's own words. Try a longer or clearer request.",
      status,
    );
  }
  if (status === 500) {
    return new AnalysisFailure(
      "unavailable",
      "The analysis server is not set up yet (the server-side API key may be missing).",
      status,
    );
  }
  return new AnalysisFailure(
    "unavailable",
    serverMessage
      ? `The AI service is unavailable (${serverMessage}). Please try again.`
      : "The AI service did not respond. Please try again.",
    status,
  );
}

/** Put masked phone numbers and emails back into every text field of the result. */
export function restoreAnalysis(
  result: AnalysisResult,
  replacements: MaskReplacement[],
): AnalysisResult {
  if (replacements.length === 0) return result;
  const back = (text: string) => restoreSensitiveInfo(text, replacements);
  const backOrNull = (text: string | null) => (text === null ? null : back(text));
  return {
    items: result.items.map((item) => ({
      ...item,
      title: back(item.title),
      value: backOrNull(item.value),
      quote: backOrNull(item.quote),
    })),
    questions: result.questions.map((q) => ({
      ...q,
      text: back(q.text),
      why: back(q.why),
      options: q.options.map(back),
    })),
    vagueTerms: result.vagueTerms.map((v) => ({ term: back(v.term), quote: back(v.quote) })),
    blockedGuesses: result.blockedGuesses,
  };
}

/** Call /api/analyze with masked text. Returns the checked result for the ORIGINAL text. */
export async function fetchAnalysis(
  request: string,
  projectType: ProjectType,
  fetchImpl: typeof fetch = fetch,
): Promise<AnalysisResult> {
  const { maskedText, replacements } = maskSensitiveInfo(request);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetchImpl("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request: maskedText, projectType }),
      signal: controller.signal,
    });
  } catch {
    throw new AnalysisFailure(
      "network",
      "Could not reach the analysis server. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timer);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }

  if (!response.ok) {
    const serverMessage =
      typeof body === "object" && body !== null && "error" in body
        ? String((body as { error: unknown }).error)
        : undefined;
    throw failureFromStatus(response.status, serverMessage);
  }

  const parsed = AnalysisResultSchema.safeParse(body);
  if (!parsed.success) {
    throw new AnalysisFailure(
      "invalid",
      "The AI reply was not in the expected format, so it was discarded. Please try again.",
    );
  }

  return restoreAnalysis(parsed.data, replacements);
}

const FALLBACK_NOTE =
  "Saved example result. The live AI could not be reached, so this pre-analysed example is shown instead. Custom requests need the live AI.";

/** A saved example for this exact request, if there is one. Never invents anything. */
async function savedExample(
  request: string,
  projectType: ProjectType,
): Promise<ProjectReview | null> {
  const preset = EXAMPLE_PRESETS.find((p) => p.requestText.trim() === request);
  if (preset) {
    const review = await runSimulatedAnalysis(request, projectType);
    return { ...review, isSimulated: true, simulationNotice: FALLBACK_NOTE };
  }

  const example = EXAMPLES.find((e) => e.request.trim() === request);
  if (example) {
    const review = analysisToReview(example.request, example.projectType, example.result);
    return { ...review, isSimulated: true, simulationNotice: FALLBACK_NOTE };
  }

  return null;
}

/** The one function the store calls. Throws AnalysisFailure with a friendly message. */
export async function runAnalysis(
  rawRequest: string,
  projectType: ProjectType,
  fetchImpl: typeof fetch = fetch,
): Promise<ProjectReview> {
  const request = rawRequest.trim();

  try {
    const result = await fetchAnalysis(request, projectType, fetchImpl);
    return analysisToReview(request, projectType, result);
  } catch (error) {
    if (error instanceof AnalysisFailure && error.kind !== "rejected") {
      const fallback = await savedExample(request, projectType);
      if (fallback) return fallback;
    }
    throw error;
  }
}
