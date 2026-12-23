/**
 * Adapters between the two type systems (Member 3).
 *
 *  - Arun's screens use ProjectReview (src/types/brief.ts).
 *  - The shared contract and the AI output use Project / AnalysisResult
 *    (src/lib/types.ts).
 *
 * These two functions let both sides keep their own shapes, so nobody has to
 * rewrite their screens. Safety rule: an item that is not confirmed never
 * carries a value, and a missing item never carries a quote.
 */

import type {
  AnalysisResult,
  Category,
  Importance,
  Item,
  Project,
  ProjectType,
  Question,
  Scope,
  Status,
} from "./types";
import type {
  ClarificationQuestion,
  DeliverableItem,
  ProjectReview,
  RequirementImportance,
  RequirementItem,
} from "@/types/brief";

export const TO_BE_CONFIRMED = "To be confirmed";

const TITLE_LENGTH = 40;

/** Turn the pasted request into a short title for the Recent list. */
export function makeTitle(request: string): string {
  const clean = request.replace(/\s+/g, " ").trim();
  if (!clean) return "Untitled project";
  return clean.length > TITLE_LENGTH ? `${clean.slice(0, TITLE_LENGTH)}…` : clean;
}

const IMPORTANCE_TO_SHARED: Record<RequirementImportance, Importance> = {
  high: "critical",
  medium: "important",
  low: "optional",
};

const IMPORTANCE_TO_REVIEW: Record<Importance, RequirementImportance> = {
  critical: "high",
  important: "medium",
  optional: "low",
};

/**
 * Arun's categories are free text ("Scope", "Technical", "Timeline & Budget").
 * Pick our Category by keyword; anything unknown becomes "other".
 */
export function mapCategory(text: string): Category {
  const t = text.toLowerCase();
  if (/(deadline|timeline|launch|schedule|date)/.test(t)) return "deadline";
  if (/(budget|cost|price|pricing|funding|fee)/.test(t)) return "budget";
  if (/(design|visual|style|brand|logo|look)/.test(t)) return "design";
  if (/(content|copy|text|photo|image|media)/.test(t)) return "content";
  if (/(deliverable|scope|page)/.test(t)) return "deliverable";
  if (/(feature|function|technical|integration|order|payment|operation|delivery)/.test(t)) return "feature";
  return "other";
}

const CATEGORY_LABEL: Record<Category, string> = {
  deliverable: "Deliverable",
  feature: "Feature",
  deadline: "Deadline",
  budget: "Budget",
  content: "Content",
  design: "Design",
  other: "Other",
};

/** Arun's review -> the shared Project (used for the brief, checklist and saving). */
export function reviewToProject(review: ProjectReview): Project {
  const items: Item[] = review.requirements.map((r) => {
    const confirmed = r.status === "confirmed";
    const scope: Scope = confirmed ? "in_scope" : "unknown";
    return {
      id: r.id,
      title: r.title,
      category: mapCategory(r.category),
      status: r.status as Status,
      importance: IMPORTANCE_TO_SHARED[r.importance] ?? "important",
      // Only confirmed items keep a value; the rest stay unknown.
      value: confirmed && r.value.trim() ? r.value : null,
      // A missing item never has a quote.
      quote: r.status === "missing" ? null : r.supportingQuote,
      scope,
    };
  });

  const titleById = new Map(items.map((i) => [i.id, i.title]));

  const questions: Question[] = review.questions.map((q) => {
    const itemId = q.relatedRequirementId ?? "";
    const itemTitle = titleById.get(itemId);
    return {
      id: q.id,
      itemId,
      text: q.question,
      why:
        q.why ??
        (itemTitle ? `Needed to confirm: ${itemTitle}.` : "Needed to confirm the scope."),
      options: q.options ?? [],
    };
  });

  return {
    id: review.id,
    title: makeTitle(review.originalRequest),
    createdAt: review.analyzedAt,
    updatedAt: review.analyzedAt,
    projectType: review.projectType,
    request: review.originalRequest,
    checklistDone: [],
    items,
    questions,
    vagueTerms: review.vagueTerms ?? [],
    blockedGuesses: 0,
  };
}

/** Categories that describe something to build (not when or how much). */
const DELIVERABLE_CATEGORIES: Category[] = ["deliverable", "feature", "content", "design"];

function makeId(): string {
  return `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** The real API result -> Arun's review, so his screens can show it. */
export function analysisToReview(
  request: string,
  projectType: ProjectType,
  result: AnalysisResult,
  id: string = makeId(),
): ProjectReview {
  const requirements: RequirementItem[] = result.items.map((item) => {
    const start = item.quote ? request.indexOf(item.quote) : -1;
    return {
      id: item.id,
      title: item.title,
      category: CATEGORY_LABEL[item.category],
      status: item.status,
      importance: IMPORTANCE_TO_REVIEW[item.importance],
      value: item.status === "confirmed" && item.value ? item.value : TO_BE_CONFIRMED,
      supportingQuote: item.status === "missing" ? null : item.quote,
      quoteOffset:
        item.quote && start >= 0 && item.status !== "missing"
          ? { start, end: start + item.quote.length }
          : null,
    };
  });

  const importanceById = new Map(result.items.map((i) => [i.id, i.importance]));

  const questions: ClarificationQuestion[] = result.questions.map((q) => ({
    id: q.id,
    question: q.text,
    priority: IMPORTANCE_TO_REVIEW[importanceById.get(q.itemId) ?? "important"],
    relatedRequirementId: q.itemId,
    answer: "",
    why: q.why,
    options: q.options,
  }));

  const deliverables: DeliverableItem[] = result.items
    .filter((i) => DELIVERABLE_CATEGORIES.includes(i.category) && i.scope !== "out_of_scope")
    .map((i) => {
      const confirmed = i.status === "confirmed";
      return {
        id: `del-${i.id}`,
        title: i.title,
        status: confirmed ? "confirmed" : "unresolved",
        note: confirmed
          ? undefined
          : i.status === "missing"
            ? "Not mentioned by the client"
            : "Pending client confirmation",
      };
    });

  return {
    id,
    projectType,
    originalRequest: request,
    analyzedAt: new Date().toISOString(),
    isSimulated: false,
    simulationNotice: "",
    requirements,
    questions,
    deliverables,
    vagueTerms: result.vagueTerms.map((v) => ({ term: v.term, quote: v.quote })),
  };
}

/**
 * After the user edits requirements, keep the checklist in step: rows made from a
 * requirement follow its title and status, and disappear when it is deleted.
 * Rows that were not made from a requirement are left alone.
 */
export function syncDeliverables(
  deliverables: DeliverableItem[],
  before: RequirementItem[],
  after: RequirementItem[],
): DeliverableItem[] {
  const beforeIds = new Set(before.map((r) => `del-${r.id}`));
  const afterById = new Map(after.map((r) => [`del-${r.id}`, r]));

  return deliverables.flatMap((row): DeliverableItem[] => {
    const req = afterById.get(row.id);
    if (!req) return beforeIds.has(row.id) ? [] : [row];
    if (req.status === "confirmed") {
      return [{ id: row.id, title: req.title, status: "confirmed" }];
    }
    return [
      {
        id: row.id,
        title: req.title,
        status: "unresolved",
        note: req.status === "missing" ? "Not mentioned by the client" : "Pending client confirmation",
      },
    ];
  });
}
