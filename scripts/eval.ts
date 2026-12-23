/**
 * AI answer quality eval.
 *
 *   PowerShell:  $env:EVAL_URL="https://your-app.vercel.app"; npm run eval
 *
 * Sends every request in src/data/evalRequests.json to /api/analyze, checks the
 * answers and writes eval-report.md. Raw answers go to eval-results/results.json.
 * "npm run eval -- --recheck" rebuilds the report from that file without AI calls.
 *
 * This script never reads the Gemini key: only the server has it.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { SYSTEM_PROMPT } from "../src/lib/prompt.ts";
import {
  buildReport,
  checkResponse,
  compareExpectations,
  parseBannedJargon,
  type CaseResult,
  type EvalCase,
  type EvalOutcome,
} from "./evalChecks.ts";
import { EXPECTATIONS } from "./evalExpectations.ts";

const GAP_MS = 2_000;
const RETRY_WAIT_MS = 30_000;
const TIMEOUT_MS = 40_000;

const root = new URL("../", import.meta.url);
const casesFile = new URL("src/data/evalRequests.json", root);
const resultsDir = new URL("eval-results/", root);
const resultsFile = new URL("results.json", resultsDir);
const reportFile = new URL("eval-report.md", root);

type SavedRun = { date: string; target: string; outcomes: EvalOutcome[] };

function endpointFrom(raw: string): URL {
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (url.pathname === "/") url.pathname = "/api/analyze";
  return url;
}

/** Belt and braces: never write anything that looks like a Google API key to disk. */
const redact = (text: string) => text.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_KEY]");

async function callOnce(endpoint: URL, testCase: EvalCase): Promise<EvalOutcome> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request: testCase.request, projectType: testCase.projectType }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = redact(await response.text());
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    const outcome: EvalOutcome = { id: testCase.id, httpStatus: response.status };
    const answer = body as Partial<EvalOutcome["body"] & { error: string }> | undefined;
    if (response.ok && Array.isArray(answer?.items) && Array.isArray(answer.questions)) {
      outcome.body = answer as EvalOutcome["body"];
    } else {
      outcome.error = answer?.error ?? "The reply was not an analysis result.";
    }
    return outcome;
  } catch (error) {
    return { id: testCase.id, httpStatus: null, error: (error as Error).message };
  }
}

async function callWithRetry(endpoint: URL, testCase: EvalCase): Promise<EvalOutcome> {
  const first = await callOnce(endpoint, testCase);
  if (first.body || ![null, 429, 503, 504].includes(first.httpStatus)) return first;
  console.log(`${testCase.id}: busy or unreachable, trying once more in ${RETRY_WAIT_MS / 1000}s`);
  await sleep(RETRY_WAIT_MS);
  return callOnce(endpoint, testCase);
}

async function runLive(cases: EvalCase[]): Promise<SavedRun> {
  const raw = process.env.EVAL_URL?.trim();
  if (!raw) {
    throw new Error(
      'Set EVAL_URL first, for example in PowerShell:\n  $env:EVAL_URL="https://your-app.vercel.app"; npm run eval',
    );
  }
  const endpoint = endpointFrom(raw);
  const target = `${endpoint.host}${endpoint.pathname}`; // no query string: it could hold a token
  console.log(`Sending ${cases.length} requests to ${target}`);

  const outcomes: EvalOutcome[] = [];
  for (const [index, testCase] of cases.entries()) {
    if (index > 0) await sleep(GAP_MS);
    const outcome = await callWithRetry(endpoint, testCase);
    outcomes.push(outcome);
    console.log(`${testCase.id}: ${outcome.body ? "answered" : `failed (${outcome.httpStatus ?? "no response"})`}`);
  }

  const run = { date: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC", target, outcomes };
  await mkdir(resultsDir, { recursive: true });
  await writeFile(resultsFile, JSON.stringify(run, null, 2));
  return run;
}

async function main(): Promise<void> {
  const cases = JSON.parse(await readFile(casesFile, "utf8")) as EvalCase[];
  const banned = parseBannedJargon(SYSTEM_PROMPT);
  const run = process.argv.includes("--recheck")
    ? (JSON.parse(await readFile(resultsFile, "utf8")) as SavedRun)
    : await runLive(cases);

  const results: CaseResult[] = cases.map((testCase) => {
    const outcome = run.outcomes.find((o) => o.id === testCase.id) ?? {
      id: testCase.id,
      httpStatus: null,
      error: "Not in the saved results.",
    };
    const problems = outcome.body
      ? [
          ...checkResponse(testCase.request, outcome.body, banned),
          ...compareExpectations(testCase.request, outcome.body, EXPECTATIONS[testCase.id] ?? []),
        ]
      : [];
    return { testCase, outcome, problems };
  });

  await writeFile(reportFile, buildReport(results, run));
  const tested = results.filter((r) => r.outcome.body);
  const passed = tested.filter((r) => r.problems.length === 0).length;
  console.log(`Done: ${passed} of ${tested.length} tested requests passed. See eval-report.md`);
  if (tested.length === 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error((error as Error).message);
  process.exitCode = 1;
});
