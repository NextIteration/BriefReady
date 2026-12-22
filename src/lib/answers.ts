/**
 * Save & Review logic (integration). Pure functions, easy to test.
 *
 * The client's answers are added to the END of the original request under a
 * clear heading, and the whole text is analysed again in ONE AI call. That
 * way every quote can still be checked against real client words, and no
 * server change is needed.
 */

import { MAX_REQUEST_LENGTH } from "@/types/brief";
import type {
  ChangeNote,
  ClarificationQuestion,
  ClientAnswer,
  ProjectReview,
  RequirementItem,
} from "@/types/brief";

export const ANSWERS_MARKER = "\n\n--- Client answers ---\n";

export function baseRequestOf(text: string): string {
  const at = text.indexOf(ANSWERS_MARKER);
  return at === -1 ? text : text.slice(0, at);
}

export function buildCombinedRequest(base: string, answers: ClientAnswer[]): string {
  if (answers.length === 0) return base;
  const lines = answers.map((a) => `Q: ${a.question.trim()}\nA: ${a.answer.trim()}`);
  return `${base}${ANSWERS_MARKER}${lines.join("\n\n")}`;
}

export type AnswerCheck = { ok: true } | { ok: false; message: string };

/**
 * All-or-nothing check. If one answer is bad, NOTHING is saved.
 * `raw` holds what the user typed for each question they touched.
 */
export function validateAnswers(
  raw: { question: string; answer: string }[],
  base: string,
  earlier: ClientAnswer[],
): AnswerCheck {
  if (raw.length === 0) {
    return { ok: false, message: "Answer at least one question first." };
  }
  const empty = raw.find((r) => r.answer.trim() === "");
  if (empty) {
    return {
      ok: false,
      message: `Please type your answer for "${empty.question.slice(0, 60)}" (or clear that choice). Nothing was saved.`,
    };
  }
  const combined = buildCombinedRequest(base, [...earlier, ...raw]);
  if (combined.length > MAX_REQUEST_LENGTH) {
    return {
      ok: false,
      message: `The request plus answers would be ${combined.length.toLocaleString()} characters; the limit is ${MAX_REQUEST_LENGTH.toLocaleString()}. Shorten your answers. Nothing was saved.`,
    };
  }
  return { ok: true };
}

const norm = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Merge a fresh analysis into the previous review:
 *  - flag items that were confirmed before and now changed or went unclear,
 *  - keep the user's manual edits,
 *  - mark questions on brand-new gaps as follow-ups,
 *  - never re-ask a question that was already answered.
 */
export function mergeAfterAnswers(
  previous: ProjectReview,
  fresh: ProjectReview,
  answers: ClientAnswer[],
): ProjectReview {
  const oldByTitle = new Map(previous.requirements.map((r) => [norm(r.title), r]));
  const newTitles = new Set(fresh.requirements.map((r) => norm(r.title)));
  const notes: ChangeNote[] = [];

  const requirements: RequirementItem[] = fresh.requirements.map((req) => {
    const old = oldByTitle.get(norm(req.title));
    if (!old) return req;

    if (old.isManuallyEdited) {
      notes.push({
        kind: "kept_edit",
        title: old.title,
        message: "Your manual edit was kept. The new analysis did not overwrite it.",
      });
      return old;
    }

    if (old.status === "confirmed") {
      if (req.status !== "confirmed") {
        notes.push({
          kind: "conflict",
          title: req.title,
          message: `Was confirmed ("${old.value}"), but after the client's answers it is now ${req.status}. Please check.`,
        });
      } else if (norm(req.value) !== norm(old.value)) {
        notes.push({
          kind: "conflict",
          title: req.title,
          message: `Value changed from "${old.value}" to "${req.value}". Please check which is right.`,
        });
      }
    }
    return req;
  });

  // Manual edits whose item the new analysis dropped are kept, not lost.
  for (const old of previous.requirements) {
    if (old.isManuallyEdited && !newTitles.has(norm(old.title))) {
      requirements.push(old);
      notes.push({
        kind: "kept_edit",
        title: old.title,
        message: "Your manual edit was kept even though the new analysis did not list it.",
      });
    }
  }

  const oldTitles = new Set(previous.requirements.map((r) => norm(r.title)));
  const reqById = new Map(requirements.map((r) => [r.id, r]));
  const answeredTexts = new Set(answers.map((a) => norm(a.question)));

  const questions: ClarificationQuestion[] = fresh.questions
    .filter((q) => !answeredTexts.has(norm(q.question)))
    .map((q) => {
      const related = q.relatedRequirementId ? reqById.get(q.relatedRequirementId) : undefined;
      const isNewGap = related ? !oldTitles.has(norm(related.title)) : false;
      return isNewGap ? { ...q, isFollowUp: true } : q;
    });

  return {
    ...fresh,
    id: previous.id,
    originalRequest: fresh.originalRequest,
    requirements,
    questions,
    clientAnswers: answers,
    changeNotes: notes,
    isSimulated: false,
    simulationNotice: "",
  };
}
