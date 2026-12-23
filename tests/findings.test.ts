import { describe, expect, it, vi } from "vitest";
import { createAnalyzeHandler } from "../api/analyze";
import { buildClientMessage } from "@/lib/questions";
import { maskSensitiveInfo, restoreSensitiveInfo } from "@/lib/mask";
import {
  buildUrlForRoute,
  parseRouteFromSearch,
  routesEqual,
} from "@/lib/navigation";
import {
  normalizeRequirementDrafts,
  validateRequirementDrafts,
} from "@/lib/requirementValidation";
import { useBriefStore } from "@/store/useBriefStore";
import type { RequirementItem } from "@/types/brief";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFakeApiPayload(quote: string, value: string | null = null) {
  return {
    items: [
      {
        id: "REQ-1",
        title: "Contact details",
        category: "other",
        status: "confirmed",
        importance: "important",
        value,
        quote,
        scope: "in_scope",
      },
    ],
    questions: [
      {
        id: "Q-1",
        itemId: "REQ-1",
        text: "When do you need this?",
        why: "Helps plan the schedule.",
        options: ["This week", "Next week"],
      },
    ],
    vagueTerms: [],
    blockedGuesses: 0,
  };
}

describe("Point 4: client message omits predefined options", () => {
  it("lists numbered questions without options or Other", () => {
    const msg = buildClientMessage([
      {
        question: {
          id: "Q-1",
          itemId: "REQ-1",
          text: "How much would you like to spend?",
          why: "Helps plan scope.",
          options: ["Low", "Medium", "High"],
        },
        item: {
          id: "REQ-1",
          title: "Budget",
          category: "budget",
          status: "missing",
          importance: "critical",
          value: null,
          quote: null,
          scope: "unknown",
        },
        options: ["Low", "Medium", "High"],
      },
    ]);

    expect(msg).toContain("1. How much would you like to spend?");
    expect(msg).not.toContain("Possible options:");
    expect(msg).not.toContain("Other (please specify)");
    expect(msg).not.toContain("Low / Medium");
    expect(msg).toContain("Please reply with your answers.");
  });
});

describe("Points 5 & 6: URL route parsing and building", () => {
  it("parses input and review routes accurately", () => {
    expect(parseRouteFromSearch("")).toEqual({ screen: "input", projectId: null });
    expect(parseRouteFromSearch("?screen=review&project=rev-123")).toEqual({
      screen: "review",
      projectId: "rev-123",
    });
    expect(parseRouteFromSearch("?screen=review")).toEqual({
      screen: "review",
      projectId: null,
    });
  });

  it("builds URLs while preserving unrelated query params", () => {
    expect(
      buildUrlForRoute({ screen: "review", projectId: "rev-42" }, "/", "?foo=bar"),
    ).toBe("/?foo=bar&screen=review&project=rev-42");
    expect(
      buildUrlForRoute({ screen: "input", projectId: null }, "/", "?foo=bar&screen=review&project=rev-42"),
    ).toBe("/?foo=bar");
    expect(
      buildUrlForRoute({ screen: "input", projectId: null }, "/", "?screen=review&project=rev-42"),
    ).toBe("/");
  });

  it("compares routes to prevent duplicate history entries", () => {
    expect(
      routesEqual(
        { screen: "review", projectId: "rev-1" },
        { screen: "review", projectId: "rev-1" },
      ),
    ).toBe(true);
    expect(
      routesEqual(
        { screen: "review", projectId: "rev-1" },
        { screen: "review", projectId: "rev-2" },
      ),
    ).toBe(false);
    expect(
      routesEqual(
        { screen: "input", projectId: null },
        { screen: "review", projectId: null },
      ),
    ).toBe(false);
  });
});

describe("Point 7: privacy masking & Gemini payload verification", () => {
  it("masks synthetic emails and international/Indian phones with unique placeholders", () => {
    const input = [
      "Email ops@example-test.in or billing@example-test.in.",
      "Call +91 98000 11223, +91 80 2345 6789, +44 20 7946 0958, or (415) 555-0199.",
      "Repeat email ops@example-test.in.",
    ].join(" ");

    const { maskedText, replacements } = maskSensitiveInfo(input);
    expect(maskedText).not.toContain("ops@example-test.in");
    expect(maskedText).not.toContain("billing@example-test.in");
    expect(maskedText).not.toContain("98000 11223");
    expect(maskedText).not.toContain("2345 6789");
    expect(maskedText).not.toContain("+91 80");
    expect(maskedText).not.toContain("+44 20");
    expect(maskedText).not.toContain("7946 0958");
    expect(maskedText).not.toContain("555-0199");

    const placeholders = replacements.map((r) => r.placeholder);
    expect(new Set(placeholders).size).toBe(placeholders.length);
    expect(restoreSensitiveInfo(maskedText, replacements)).toBe(input);
  });

  it("preserves budgets, dates, quantities, and deadlines", () => {
    const text =
      "Budget is 10000-20000 or Rs. 15000000 or ₹25000000 or $10000000. Need 6 pages and 1200 units by 2027-03-28 (20270328). Deadline 28 March 2027.";
    const { maskedText, replacements } = maskSensitiveInfo(text);
    expect(replacements).toHaveLength(0);
    expect(maskedText).toBe(text);
  });

  it("masks initial analysis, Save & Reanalyse, and Save & Review payloads sent to /api/analyze", async () => {
    const capturedBodies: string[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body)) as { request: string };
      capturedBodies.push(parsed.request);
      return jsonResponse(200, makeFakeApiPayload(parsed.request.slice(0, 20), "Contact [EMAIL_1]"));
    });

    vi.stubGlobal("fetch", fetchMock);
    try {
      useBriefStore.setState({
        activeScreen: "input",
        review: null,
        isOffline: false,
        isAnalyzing: false,
        analysisError: null,
      });

      // 1. Initial analysis
      const initial = "Need a site. Mail fake.client@example.test or call +91 90000 12345. Budget Rs. 15000000.";
      const ok1 = await useBriefStore.getState().analyzeRequest(initial, "website");
      expect(ok1).toBe(true);
      expect(capturedBodies[0]).not.toContain("fake.client@example.test");
      expect(capturedBodies[0]).not.toContain("90000 12345");
      expect(capturedBodies[0]).toContain("[EMAIL_1]");
      expect(capturedBodies[0]).toContain("[PHONE_1]");
      expect(capturedBodies[0]).toContain("Rs. 15000000");

      // Restored locally in final review
      expect(useBriefStore.getState().review?.requirements[0].value).toContain("fake.client@example.test");

      // 2. Save & Reanalyse
      const edited = "Need a site. Mail owner.updated@example.test or call +91 91111 22233. Budget 50000-80000.";
      const ok2 = await useBriefStore.getState().analyzeRequest(edited, "website");
      expect(ok2).toBe(true);
      expect(capturedBodies[1]).not.toContain("owner.updated@example.test");
      expect(capturedBodies[1]).not.toContain("91111 22233");
      expect(capturedBodies[1]).toContain("[EMAIL_1]");
      expect(capturedBodies[1]).toContain("[PHONE_1]");
      expect(capturedBodies[1]).toContain("Budget 50000-80000");

      // 3. Save & Review with clarification answers containing new contact info
      const answerRes = await useBriefStore.getState().saveAnswersAndReview([
        {
          question: "Who should receive enquiries?",
          answer: "Send to backup@example.test or +44 20 7946 0111.",
        },
      ]);
      expect(answerRes.ok).toBe(true);
      expect(capturedBodies[2]).not.toContain("owner.updated@example.test");
      expect(capturedBodies[2]).not.toContain("91111 22233");
      expect(capturedBodies[2]).not.toContain("backup@example.test");
      expect(capturedBodies[2]).not.toContain("7946 0111");
      expect(capturedBodies[2]).toContain("[EMAIL_1]");
      expect(capturedBodies[2]).toContain("[EMAIL_2]");
      expect(capturedBodies[2]).toContain("[PHONE_1]");
      expect(capturedBodies[2]).toContain("[PHONE_2]");
      // Previous review metadata is never sent in outgoing payload
      expect(capturedBodies[2]).not.toContain("REQ-1");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("api/analyze passes only the masked prompt to Gemini", async () => {
    let seenPrompt = "";
    const handler = createAnalyzeHandler({
      getApiKey: () => "fake-test-key",
      generateContent: async (params) => {
        seenPrompt = params.prompt;
        return JSON.stringify({
          items: [
            {
              ref: "i1",
              title: "Website",
              category: "deliverable",
              status: "confirmed",
              importance: "critical",
              value: "Website",
              quote: "Need a site for [EMAIL_1] and [PHONE_1]",
              scope: "in_scope",
            },
          ],
          questions: [],
          vagueTerms: [],
        });
      },
    });

    const { maskedText } = maskSensitiveInfo(
      "Need a site for secret@example.test and +91 98765 00011",
    );

    let statusCode = 0;
    const req = {
      method: "POST",
      body: { request: maskedText, projectType: "website" },
    } as never;
    const res = {
      setHeader: () => undefined,
      status(code: number) {
        statusCode = code;
        return this;
      },
      json: () => undefined,
      end: () => undefined,
    } as never;

    await handler(req, res);
    expect(statusCode).toBe(200);
    expect(seenPrompt).toContain("[EMAIL_1]");
    expect(seenPrompt).toContain("[PHONE_1]");
    expect(seenPrompt).not.toContain("secret@example.test");
    expect(seenPrompt).not.toContain("98765 00011");
  });
});

describe("Point 8: manual edit validation", () => {
  const baseReq = (overrides: Partial<RequirementItem>): RequirementItem => ({
    id: "REQ-1",
    title: "Logo",
    category: "Deliverable",
    status: "confirmed",
    importance: "high",
    value: "Simple wordmark",
    supportingQuote: "need a logo",
    ...overrides,
  });

  it("rejects empty or whitespace-only titles", () => {
    const errors = validateRequirementDrafts([baseReq({ title: "   " })]);
    expect(errors["REQ-1"]?.title).toBeTruthy();
  });

  it("rejects empty, whitespace, or 'To be confirmed' values for confirmed items", () => {
    expect(validateRequirementDrafts([baseReq({ value: "" })])["REQ-1"]?.value).toBeTruthy();
    expect(validateRequirementDrafts([baseReq({ value: "   " })])["REQ-1"]?.value).toBeTruthy();
    expect(
      validateRequirementDrafts([baseReq({ value: "To be confirmed" })])["REQ-1"]?.value,
    ).toBeTruthy();
  });

  it("allows empty values for unclear and missing items and normalizes them to 'To be confirmed'", () => {
    const drafts: RequirementItem[] = [
      baseReq({ id: "REQ-1", status: "unclear", value: "  ", supportingQuote: "simple logo" }),
      baseReq({ id: "REQ-2", status: "missing", value: "", supportingQuote: "should clear" }),
      baseReq({ id: "REQ-3", status: "confirmed", title: "  Pages  ", value: "  5 pages  " }),
    ];

    expect(validateRequirementDrafts(drafts)).toEqual({});
    const normalized = normalizeRequirementDrafts(drafts);
    expect(normalized[0].value).toBe("To be confirmed");
    expect(normalized[0].supportingQuote).toBe("simple logo");
    expect(normalized[1].value).toBe("To be confirmed");
    expect(normalized[1].supportingQuote).toBeNull();
    expect(normalized[2].title).toBe("Pages");
    expect(normalized[2].value).toBe("5 pages");
  });
});
