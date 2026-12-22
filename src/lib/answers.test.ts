import { describe, expect, it, vi } from "vitest";
import { EXAMPLES } from "@/data/examples";
import { analysisToReview } from "./adapters";
import {
  ANSWERS_MARKER,
  baseRequestOf,
  buildCombinedRequest,
  mergeAfterAnswers,
  validateAnswers,
} from "./answers";
import { MAX_REQUEST_LENGTH } from "@/types/brief";

const ex = EXAMPLES[0];
const review = () => analysisToReview(ex.request, ex.projectType, ex.result, "keep-id");

describe("answers: combine and validate", () => {
  it("adds answers after a clear heading and can split them off again", () => {
    const combined = buildCombinedRequest("base text", [{ question: "When?", answer: "June" }]);
    expect(combined).toContain(ANSWERS_MARKER);
    expect(baseRequestOf(combined)).toBe("base text");
  });

  it("rejects the whole batch if one answer is empty", () => {
    const result = validateAnswers(
      [
        { question: "A?", answer: "yes" },
        { question: "B?", answer: "  " },
      ],
      "base",
      [],
    );
    expect(result.ok).toBe(false);
  });

  it("rejects when the request plus answers is too long", () => {
    const result = validateAnswers(
      [{ question: "A?", answer: "x".repeat(MAX_REQUEST_LENGTH) }],
      "base",
      [],
    );
    expect(result.ok).toBe(false);
  });

  it("accepts a normal batch", () => {
    expect(validateAnswers([{ question: "A?", answer: "June" }], "base", []).ok).toBe(true);
  });
});

describe("answers: merge after the new analysis", () => {
  it("flags a previously confirmed item that is now unclear, and keeps the id", () => {
    const before = review();
    const confirmed = before.requirements.find((r) => r.status === "confirmed")!;
    const after = review();
    after.requirements = after.requirements.map((r) =>
      r.id === confirmed.id ? { ...r, status: "unclear", value: "To be confirmed" } : r,
    );
    const merged = mergeAfterAnswers(before, after, [{ question: "Q?", answer: "A" }]);
    expect(merged.id).toBe("keep-id");
    expect(merged.changeNotes?.some((n) => n.kind === "conflict" && n.title === confirmed.title)).toBe(true);
    expect(merged.clientAnswers).toHaveLength(1);
  });

  it("flags a changed value", () => {
    const before = review();
    const confirmed = before.requirements.find((r) => r.status === "confirmed")!;
    const after = review();
    after.requirements = after.requirements.map((r) =>
      r.id === confirmed.id ? { ...r, value: "something else entirely" } : r,
    );
    const merged = mergeAfterAnswers(before, after, []);
    expect(merged.changeNotes?.[0].message).toMatch(/Value changed/);
  });

  it("keeps the user's manual edit", () => {
    const before = review();
    before.requirements[0] = { ...before.requirements[0], title: before.requirements[0].title, value: "My own wording", isManuallyEdited: true };
    const after = review();
    const merged = mergeAfterAnswers(before, after, []);
    const kept = merged.requirements.find((r) => r.title === before.requirements[0].title)!;
    expect(kept.value).toBe("My own wording");
    expect(merged.changeNotes?.some((n) => n.kind === "kept_edit")).toBe(true);
  });

  it("marks questions on brand-new gaps as follow-ups and never re-asks answered ones", () => {
    const before = review();
    const after = review();
    after.requirements.push({
      id: "REQ-99",
      title: "A brand new gap",
      category: "Feature",
      status: "missing",
      importance: "high",
      value: "To be confirmed",
      supportingQuote: null,
    });
    after.questions.push({
      id: "Q-99",
      question: "What about the new gap?",
      priority: "high",
      relatedRequirementId: "REQ-99",
      answer: "",
    });
    const answeredText = after.questions[0].question;
    const merged = mergeAfterAnswers(before, after, [{ question: answeredText, answer: "done" }]);
    expect(merged.questions.find((q) => q.id === "Q-99")?.isFollowUp).toBe(true);
    expect(merged.questions.some((q) => q.question === answeredText)).toBe(false);
  });
});

describe("Save & Review in the store", () => {
  it("does one AI call, updates the review, and leaves it untouched when the call fails", async () => {
    vi.resetModules();
    const { useBriefStore } = await import("@/store/useBriefStore");
    const base = review();
    useBriefStore.setState({ review: base, isOffline: false });

    const fetchMock = vi.fn(async () => new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const failed = await useBriefStore.getState().saveAnswersAndReview([{ question: "Q?", answer: "A" }]);
    expect(failed.ok).toBe(false);
    expect(useBriefStore.getState().review).toBe(base);

    const bad = await useBriefStore.getState().saveAnswersAndReview([{ question: "Q?", answer: "" }]);
    expect(bad.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockImplementation(async () =>
      new Response(JSON.stringify(ex.result), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    const good = await useBriefStore.getState().saveAnswersAndReview([{ question: "Q?", answer: "A" }]);
    expect(good.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(useBriefStore.getState().review?.clientAnswers).toHaveLength(1);
    vi.unstubAllGlobals();
  });
});
