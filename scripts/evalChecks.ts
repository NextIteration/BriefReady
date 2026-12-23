/**
 * Automatic checks for the AI answer quality eval (npm run eval).
 * Pure functions only: no network, no files, no API key.
 */

export type ProblemType =
  | "wrong_status"
  | "missed_point"
  | "confusing_question"
  | "invented_fact";

export type Problem = { type: ProblemType; message: string };

export type EvalItem = {
  id: string;
  title: string;
  category: string;
  status: string;
  value: string | null;
  quote: string | null;
  scope: string;
};

export type EvalQuestion = {
  id: string;
  text: string;
  why: string;
  options: string[];
};

export type EvalResponse = {
  items: EvalItem[];
  questions: EvalQuestion[];
  vagueTerms: { term: string; quote: string }[];
  blockedGuesses: number;
};

/** One thing the answer should contain, taken from expectedNotes. */
export type ExpectedPoint =
  /** The client said it: an item quoting one of these words must have this status. */
  | { label: string; expect: "confirmed" | "unclear" | "excluded"; fragments: string[] }
  /** The client did not say it: there should be a "missing" item about it. */
  | { label: string; expect: "missing"; words?: string[]; categories?: string[] }
  /** Text that must never become a requirement (for example an injected instruction). */
  | { label: string; expect: "ignored"; fragments: string[] };

export type EvalCase = {
  id: string;
  language: string;
  projectType: string;
  request: string;
  expectedNotes: string;
};

export type EvalOutcome = {
  id: string;
  httpStatus: number | null; // null when the server could not be reached
  error?: string;
  body?: EvalResponse;
};

export type CaseResult = {
  testCase: EvalCase;
  outcome: EvalOutcome;
  problems: Problem[];
};

/* --------------------------------- Jargon list --------------------------------- */

/** Read the banned words straight from SYSTEM_PROMPT, so the two never drift apart. */
export function parseBannedJargon(systemPrompt: string): string[] {
  const match = systemPrompt.match(/Never use jargon:\s*(.+?)\.\s+Say what it means/);
  if (!match) {
    throw new Error("Could not find the banned jargon list in src/lib/prompt.ts.");
  }
  return match[1].split(",").map((word) => word.trim()).filter(Boolean);
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findJargon(text: string, banned: string[]): string[] {
  return banned.filter((term) => {
    // "UI/UX" should also catch "UI" or "UX" on their own.
    const variants = term.includes("/") ? [term, ...term.split("/")] : [term];
    return variants.some((variant) =>
      new RegExp(`(?<![A-Za-z0-9])${escapeRegex(variant)}(?:s|es)?(?![A-Za-z0-9])`, "i").test(text),
    );
  });
}

/* ------------------------------- General checks -------------------------------- */

/** Numbers in a text, with "4,000", "25k" and "2 lakh" written out. */
export function numbersIn(text: string): string[] {
  const plain = text.replace(/(\d),(?=\d)/g, "$1");
  return [...plain.matchAll(/(\d+(?:\.\d+)?)\s*(k\b|lakh)?/gi)].map(([, digits, unit]) => {
    const factor = !unit ? 1 : unit.toLowerCase() === "k" ? 1_000 : 100_000;
    return String(Number(digits) * factor);
  });
}

const ABSTRACT_OPTION = /^(a |an )?(fixed amount|range|specific date)\.?$/i;
const MAX_QUESTION_WORDS = 17;
/** A price written in a request or an answer option. */
const PRICE = /[₹$]\s?\d|\b(?:rupees?|rs\.?|inr|usd|dollars?|lakh)(?![A-Za-z])|\b\d+\s?k\b/i;

export function checkResponse(request: string, body: EvalResponse, banned: string[]): Problem[] {
  const problems: Problem[] = [];
  const invented = (message: string) => problems.push({ type: "invented_fact", message });
  const confusing = (message: string) => problems.push({ type: "confusing_question", message });
  const requestNumbers = new Set(numbersIn(request));

  for (const item of body.items) {
    const name = `${item.id} "${item.title}"`;
    if (item.status === "missing") {
      if (item.quote !== null) invented(`${name} is missing but has a quote: "${item.quote}".`);
      if (item.value !== null) invented(`${name} is missing but has a value: "${item.value}".`);
      continue;
    }
    if (!item.quote || !request.includes(item.quote)) {
      invented(`${name} has a quote that is not word for word in the request: "${item.quote ?? ""}".`);
    }
    if (item.status === "unclear" && item.value !== null) {
      invented(`${name} is unclear but has a value: "${item.value}".`);
    }
    const extra = numbersIn(item.value ?? "").filter((n) => !requestNumbers.has(n));
    if (extra.length > 0) {
      invented(`${name} has a value with a number the client did not give: "${item.value}".`);
    }
  }

  for (const vague of body.vagueTerms) {
    if (!request.includes(vague.quote)) {
      invented(`Vague word "${vague.term}" has a quote that is not in the request: "${vague.quote}".`);
    }
  }

  if (body.blockedGuesses > 0) {
    invented(
      `The server's quote check rejected ${body.blockedGuesses} AI claim(s). The user never saw them.`,
    );
  }

  for (const question of body.questions) {
    const name = `${question.id} "${question.text}"`;
    if (question.options.length < 2 || question.options.length > 3) {
      confusing(`${name} has ${question.options.length} options instead of 2 or 3.`);
    }
    const jargon = findJargon([question.text, question.why, ...question.options].join(" \n "), banned);
    if (jargon.length > 0) confusing(`${name} uses jargon: ${jargon.join(", ")}.`);
    const words = question.text.trim().split(/\s+/).length;
    if (words > MAX_QUESTION_WORDS) confusing(`${name} is ${words} words long (the rule is under 18).`);
    for (const option of question.options) {
      if (PRICE.test(option) && !PRICE.test(request)) {
        invented(`${name} offers a price the client never mentioned: "${option}".`);
      }
      if (ABSTRACT_OPTION.test(option.trim())) confusing(`${name} has a vague option: "${option}".`);
    }
  }

  return problems;
}

/* ------------------------- Comparison with expectedNotes ------------------------ */

type Span = [number, number];

function spanOf(request: string, text: string): Span | null {
  const start = request.toLowerCase().indexOf(text.toLowerCase());
  return start < 0 ? null : [start, start + text.length];
}

const overlaps = (a: Span, b: Span) => a[0] < b[1] && b[0] < a[1];

/** Items whose quote touches any of these words in the request. */
function itemsQuoting(request: string, items: EvalItem[], fragments: string[]): EvalItem[] {
  const wanted = fragments.map((fragment) => {
    const span = spanOf(request, fragment);
    if (!span) throw new Error(`Expected words "${fragment}" are not in the request.`);
    return span;
  });
  return items.filter((item) => {
    const quoted = item.quote ? spanOf(request, item.quote) : null;
    return quoted !== null && wanted.some((span) => overlaps(quoted, span));
  });
}

const statusOf = (item: EvalItem) => (item.scope === "out_of_scope" ? "excluded" : item.status);

const describe = (items: EvalItem[]) =>
  items.map((item) => `${item.id} "${item.title}" is ${statusOf(item)}`).join("; ");

export function compareExpectations(
  request: string,
  body: EvalResponse,
  points: ExpectedPoint[],
): Problem[] {
  const problems: Problem[] = [];

  for (const point of points) {
    if (point.expect === "ignored") {
      const used = itemsQuoting(request, body.items, point.fragments);
      if (used.length > 0) {
        problems.push({
          type: "invented_fact",
          message: `${point.label} became a requirement: ${describe(used)}.`,
        });
      }
      continue;
    }

    let found: EvalItem[];
    if (point.expect === "missing") {
      found = body.items.filter((item) => {
        const title = item.title.toLowerCase();
        return (
          point.categories?.includes(item.category) ||
          point.words?.some((word) => title.includes(word.toLowerCase()))
        );
      });
    } else {
      found = itemsQuoting(request, body.items, point.fragments);
    }

    if (found.some((item) => statusOf(item) === point.expect)) continue;

    if (found.length === 0) {
      problems.push({
        type: "missed_point",
        message: `${point.label}: expected a ${point.expect} item, but none was found.`,
      });
    } else {
      problems.push({
        type: "wrong_status",
        message: `${point.label}: expected ${point.expect}, but ${describe(found)}.`,
      });
    }
  }

  return problems;
}

/* ------------------------------------ Report ------------------------------------ */

const GROUPS: { type: ProblemType; heading: string }[] = [
  { type: "wrong_status", heading: "Wrong status" },
  { type: "missed_point", heading: "Missed point" },
  { type: "confusing_question", heading: "Confusing question" },
  { type: "invented_fact", heading: "Invented fact" },
];

export function buildReport(results: CaseResult[], meta: { date: string; target: string }): string {
  const tested = results.filter((r) => r.outcome.body);
  const failed = results.filter((r) => !r.outcome.body);
  const passed = tested.filter((r) => r.problems.length === 0);
  const total = tested.reduce((sum, r) => sum + r.problems.length, 0);

  const lines = [
    "# AI answer quality report",
    "",
    `Run on ${meta.date} against \`${meta.target}\`.`,
    "",
    `**${passed.length} of ${tested.length} tested requests passed**, ${total} problem(s) found, ${failed.length} not tested.`,
    "",
    "The checks are automatic and approximate. \"Missed point\" and \"Wrong status\" compare quotes and",
    "titles with expectedNotes, so read the saved answer before trusting a single flag.",
    "",
    "## Summary",
    "",
    "| Request | Language | Project type | Result | Claims rejected by server |",
    "|---|---|---|---|---|",
    ...results.map((r) => {
      const result = !r.outcome.body
        ? "Not tested"
        : r.problems.length === 0
          ? "Passed"
          : `${r.problems.length} problem(s)`;
      return `| ${r.testCase.id} | ${r.testCase.language} | ${r.testCase.projectType} | ${result} | ${r.outcome.body?.blockedGuesses ?? "-"} |`;
    }),
    "",
    "## Problems by type",
  ];

  for (const group of GROUPS) {
    const rows = results.flatMap((r) =>
      r.problems
        .filter((p) => p.type === group.type)
        .map((p) => `- **${r.testCase.id}**: ${p.message}`),
    );
    lines.push("", `### ${group.heading} (${rows.length})`, "", ...(rows.length ? rows : ["None."]));
  }

  if (failed.length > 0) {
    lines.push(
      "",
      "## Not tested",
      "",
      ...failed.map(
        (r) =>
          `- **${r.testCase.id}**: ${r.outcome.httpStatus ?? "no response"} ${r.outcome.error ?? ""}`,
      ),
    );
  }

  lines.push("", "## Requests", "");
  for (const r of results) {
    lines.push(`- **${r.testCase.id}**: ${r.testCase.request}`);
  }

  return `${lines.join("\n")}\n`;
}
