import { describe, expect, it } from "vitest";
import cases from "../src/data/evalRequests.json";
import { SYSTEM_PROMPT } from "../src/lib/prompt";
import {
  buildReport,
  checkResponse,
  compareExpectations,
  findJargon,
  numbersIn,
  parseBannedJargon,
  type EvalItem,
  type EvalResponse,
} from "../scripts/evalChecks";
import { EXPECTATIONS } from "../scripts/evalExpectations";

const REQUEST = "bro oru website venam, simple aayirikkanam, budget 25k";
const banned = parseBannedJargon(SYSTEM_PROMPT);

function item(over: Partial<EvalItem>): EvalItem {
  return {
    id: "REQ-1",
    title: "Website",
    category: "deliverable",
    status: "confirmed",
    value: "A website",
    quote: "oru website venam",
    scope: "in_scope",
    ...over,
  };
}

function response(over: Partial<EvalResponse>): EvalResponse {
  return { items: [], questions: [], vagueTerms: [], blockedGuesses: 0, ...over };
}

const types = (problems: { type: string }[]) => problems.map((p) => p.type);

describe("banned jargon", () => {
  it("is read from the system prompt", () => {
    expect(banned).toContain("domain");
    expect(banned).toContain("payment gateway");
  });

  it("matches whole words and plurals only", () => {
    expect(findJargon("Which domains and UX do you want?", banned)).toEqual(["domain", "UI/UX"]);
    expect(findJargon("Do you need a microscope photo?", banned)).toEqual([]);
  });
});

describe("general checks", () => {
  it("accepts a clean answer", () => {
    const body = response({
      items: [
        item({}),
        item({ id: "REQ-2", status: "missing", value: null, quote: null }),
        item({ id: "REQ-3", value: "About 25,000", quote: "budget 25k" }),
      ],
    });
    expect(checkResponse(REQUEST, body, banned)).toEqual([]);
  });

  it("flags quotes, values and numbers that the client did not give", () => {
    const body = response({
      items: [
        item({ quote: "I want a website" }),
        item({ id: "REQ-2", status: "missing", value: "Next week", quote: null }),
        item({ id: "REQ-3", value: "5 pages" }),
      ],
    });
    expect(types(checkResponse(REQUEST, body, banned))).toEqual([
      "invented_fact",
      "invented_fact",
      "invented_fact",
    ]);
  });

  it("flags jargon, option counts and vague options in questions", () => {
    const body = response({
      questions: [
        { id: "Q-1", text: "Do you have hosting?", why: "To go live.", options: ["Yes", "No"] },
        { id: "Q-2", text: "How much?", why: "To plan.", options: ["A range"] },
      ],
    });
    expect(types(checkResponse(REQUEST, body, banned))).toEqual([
      "confusing_question",
      "confusing_question",
      "confusing_question",
    ]);
  });

  it("flags price options only when the client gave no price", () => {
    const body = response({
      questions: [
        { id: "Q-1", text: "How much?", why: "To plan.", options: ["Under 5,000 rupees", "You suggest"] },
      ],
    });
    expect(types(checkResponse("I need a logo, keep it affordable", body, banned))).toEqual([
      "invented_fact",
    ]);
    expect(checkResponse(REQUEST, body, banned)).toEqual([]);
  });

  it("writes out short number forms", () => {
    expect(numbersIn("$4,000, 25k, 2 lakh")).toEqual(["4000", "25000", "200000"]);
  });
});

describe("comparison with expectedNotes", () => {
  const simple = { label: "Simple design", expect: "unclear" as const, fragments: ["simple"] };
  const budget = { label: "Budget", expect: "missing" as const, categories: ["budget"] };

  it("passes when the status matches", () => {
    const body = response({
      items: [item({ status: "unclear", value: null, quote: "simple aayirikkanam" })],
    });
    expect(compareExpectations(REQUEST, body, [simple])).toEqual([]);
  });

  it("flags a wrong status", () => {
    const body = response({ items: [item({ quote: "simple aayirikkanam" })] });
    expect(types(compareExpectations(REQUEST, body, [simple]))).toEqual(["wrong_status"]);
  });

  it("flags a missed point, for quoted and for missing items", () => {
    const body = response({ items: [item({})] });
    expect(types(compareExpectations(REQUEST, body, [simple, budget]))).toEqual([
      "missed_point",
      "missed_point",
    ]);
  });

  it("requires an exclusion to be out of scope", () => {
    const point = { label: "No blog", expect: "excluded" as const, fragments: ["website"] };
    const included = response({ items: [item({})] });
    const left = response({ items: [item({ scope: "out_of_scope" })] });
    expect(types(compareExpectations(REQUEST, included, [point]))).toEqual(["wrong_status"]);
    expect(compareExpectations(REQUEST, left, [point])).toEqual([]);
  });

  it("has points for every eval request, using words that are in it", () => {
    for (const testCase of cases) {
      expect(EXPECTATIONS[testCase.id], testCase.id).toBeDefined();
      // Throws if a fragment is not part of the request.
      expect(() =>
        compareExpectations(testCase.request, response({}), EXPECTATIONS[testCase.id]),
      ).not.toThrow();
    }
  });
});

describe("report", () => {
  it("shows passes, problems by type and requests that were not tested", () => {
    const testCase = cases[0];
    const report = buildReport(
      [
        { testCase, outcome: { id: testCase.id, httpStatus: 200, body: response({}) }, problems: [] },
        {
          testCase: cases[1],
          outcome: { id: cases[1].id, httpStatus: 429, error: "Busy" },
          problems: [],
        },
      ],
      { date: "today", target: "example.test/api/analyze" },
    );
    expect(report).toContain("**1 of 1 tested requests passed**");
    expect(report).toContain("### Wrong status (0)");
    expect(report).toContain("- **EVAL-02**: 429 Busy");
  });
});
