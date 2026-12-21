/**
 * Brief and checklist builders (Member 3).
 *
 * Core rule: a guess never appears as a fact.
 *  - Only Confirmed items show a value.
 *  - Everything else shows "To be confirmed".
 *  - Out-of-scope items are listed only if the client said so (they have a quote).
 */

import type { Category, Item, Project, ProjectType } from "./types";

export const TBC = "To be confirmed";

const PROJECT_TYPE_LABEL: Record<ProjectType, string> = {
  website: "Website",
  mobile_app: "Mobile application",
  logo_branding: "Logo / branding",
  other: "Other",
};

/** One line of the brief, e.g. "Deadline: To be confirmed". */
export type BriefLine = {
  label: string;
  value: string; // a confirmed value, or "To be confirmed"
  confirmed: boolean;
  quote: string | null; // the client's exact words, when we have them
  note?: string; // e.g. "not mentioned by the client"
};

export type Brief = {
  title: string;
  projectTypeLabel: string;
  request: string;
  keyFacts: BriefLine[]; // Deadline and Budget
  confirmed: BriefLine[];
  toConfirm: BriefLine[];
  outOfScope: BriefLine[];
  openQuestions: string[];
};

const KEY_FACTS: { label: string; category: Category }[] = [
  { label: "Deadline", category: "deadline" },
  { label: "Budget", category: "budget" },
];

const KEY_CATEGORIES = new Set<Category>(KEY_FACTS.map((k) => k.category));

function isActive(item: Item): boolean {
  return item.scope !== "out_of_scope";
}

function confirmedLine(item: Item): BriefLine {
  const value = item.value?.trim();
  return {
    label: item.title,
    // A confirmed item with no stated value is still not a known value.
    value: value ? value : TBC,
    confirmed: true,
    quote: item.quote,
  };
}

function unresolvedLine(item: Item): BriefLine {
  return {
    label: item.title,
    value: TBC,
    confirmed: false,
    quote: item.status === "missing" ? null : item.quote,
    note: item.status === "missing" ? "not mentioned by the client" : undefined,
  };
}

/** Build the brief from a project. Pure: same input, same output. */
export function buildBrief(project: Project): Brief {
  const items = project.items.filter(isActive);

  const keyFacts: BriefLine[] = KEY_FACTS.map(({ label, category }) => {
    const found = items.filter((i) => i.category === category && i.status === "confirmed");
    const values = found.map((i) => i.value?.trim()).filter((v): v is string => !!v);
    return {
      label,
      value: values.length > 0 ? values.join("; ") : TBC,
      confirmed: values.length > 0,
      quote: values.length > 0 ? (found[0]?.quote ?? null) : null,
    };
  });

  // Deadline and Budget live in "Key facts", so they are not repeated below.
  const rest = items.filter((i) => !KEY_CATEGORIES.has(i.category));

  const confirmed = rest.filter((i) => i.status === "confirmed").map(confirmedLine);
  const toConfirm = rest.filter((i) => i.status !== "confirmed").map(unresolvedLine);

  // Only list out-of-scope items when the client actually said so.
  const outOfScope = project.items
    .filter((i) => i.scope === "out_of_scope" && i.quote)
    .map((i) => ({
      label: i.title,
      value: "Out of scope",
      confirmed: true,
      quote: i.quote,
    }));

  const unresolvedIds = new Set(items.filter((i) => i.status !== "confirmed").map((i) => i.id));
  const openQuestions = project.questions
    .filter((q) => unresolvedIds.has(q.itemId))
    .map((q) => q.text);

  return {
    title: project.title,
    projectTypeLabel: PROJECT_TYPE_LABEL[project.projectType],
    request: project.request,
    keyFacts,
    confirmed,
    toConfirm,
    outOfScope,
    openQuestions,
  };
}

/** Plain-text brief, ready to paste into WhatsApp or email. */
export function briefToText(brief: Brief): string {
  const lines: string[] = [
    `PROJECT BRIEF: ${brief.title}`,
    `Type: ${brief.projectTypeLabel}`,
    "",
    "KEY FACTS",
    ...brief.keyFacts.map((l) => `- ${l.label}: ${l.value}`),
    "",
    "CONFIRMED SCOPE",
    ...(brief.confirmed.length > 0
      ? brief.confirmed.map((l) => `- ${l.label}: ${l.value}`)
      : ["- None confirmed yet"]),
    "",
    "TO BE CONFIRMED",
    ...(brief.toConfirm.length > 0
      ? brief.toConfirm.map((l) => `- ${l.label}: ${TBC}`)
      : ["- Nothing left to confirm"]),
  ];

  if (brief.outOfScope.length > 0) {
    lines.push("", "OUT OF SCOPE (client said so)", ...brief.outOfScope.map((l) => `- ${l.label}`));
  }

  return lines.join("\n");
}

function withQuote(line: BriefLine): string {
  const parts = [`- **${line.label}:** ${line.value}`];
  if (line.quote) parts.push(` (client said: "${line.quote}")`);
  else if (line.note) parts.push(` (${line.note})`);
  return parts.join("");
}

/** The PRD: a Markdown file with proof quotes and the open questions. */
export function briefToMarkdown(brief: Brief): string {
  const quoted = brief.request
    .split(/\r?\n/)
    .map((l) => `> ${l}`)
    .join("\n");

  const out: string[] = [
    `# Project brief: ${brief.title}`,
    "",
    `**Project type:** ${brief.projectTypeLabel}`,
    "",
    "## Client's original request",
    "",
    quoted,
    "",
    "## Key facts",
    "",
    ...brief.keyFacts.map(withQuote),
    "",
    "## Confirmed scope",
    "",
    ...(brief.confirmed.length > 0 ? brief.confirmed.map(withQuote) : ["- None confirmed yet"]),
    "",
    "## To be confirmed",
    "",
    ...(brief.toConfirm.length > 0
      ? brief.toConfirm.map(withQuote)
      : ["- Nothing left to confirm"]),
  ];

  if (brief.outOfScope.length > 0) {
    out.push(
      "",
      "## Out of scope (client said so)",
      "",
      ...brief.outOfScope.map((l) => `- **${l.label}** (client said: "${l.quote}")`),
    );
  }

  out.push("", "## Open questions for the client", "");
  if (brief.openQuestions.length > 0) {
    out.push(...brief.openQuestions.map((q, i) => `${i + 1}. ${q}`));
  } else {
    out.push("- None");
  }

  out.push(
    "",
    "---",
    `_Draft made with BriefReady. Items marked "${TBC}" are not agreed yet._`,
  );

  return out.join("\n");
}

/* ------------------------------ Checklist ------------------------------ */

/** One row of the deliverables checklist. */
export type ChecklistRow = {
  id: string;
  title: string;
  confirmed: boolean; // only confirmed rows can be ticked
  done: boolean; // ticked (always false when not confirmed)
  note?: string;
};

/** Categories that describe something to build (not when, or how much). */
const DELIVERABLE_CATEGORIES = new Set<Category>(["deliverable", "feature", "content", "design"]);

/** Make rows from simple entries. Unconfirmed rows can never be ticked. */
export function makeChecklistRows(
  entries: { id: string; title: string; confirmed: boolean; note?: string }[],
  doneIds: readonly string[] = [],
): ChecklistRow[] {
  const done = new Set(doneIds);
  return entries.map((e) => ({
    id: e.id,
    title: e.title,
    confirmed: e.confirmed,
    done: e.confirmed && done.has(e.id),
    note: e.note,
  }));
}

/** Checklist from a project: the things to build, with ticks from checklistDone. */
export function buildChecklist(project: Project): ChecklistRow[] {
  return makeChecklistRows(
    project.items
      .filter((i) => isActive(i) && DELIVERABLE_CATEGORIES.has(i.category))
      .map((i) => ({
        id: i.id,
        title: i.title,
        confirmed: i.status === "confirmed",
        note: i.status === "missing" ? "Not mentioned by the client" : undefined,
      })),
    project.checklistDone,
  );
}

/** Plain-text checklist, ready to paste. */
export function checklistToText(rows: readonly ChecklistRow[]): string {
  if (rows.length === 0) return "DELIVERABLES CHECKLIST\n- No deliverables listed yet";
  return [
    "DELIVERABLES CHECKLIST",
    ...rows.map((r) =>
      r.confirmed ? `[${r.done ? "x" : " "}] ${r.title}` : `[ ] ${r.title}: ${TBC}`,
    ),
  ].join("\n");
}

/** A safe file name part, e.g. "bro ente bakery-kku…" -> "bro-ente-bakery-kku". */
export function fileSlug(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || "project";
}
