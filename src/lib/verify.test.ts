import { describe, expect, it } from "vitest";
import {
  findExactOriginalQuote,
  hasExplicitExclusionEvidence,
  VerificationError,
  verifyAnalysisResponse,
} from "./verify";

describe("findExactOriginalQuote", () => {
  it("returns exact substring when present", () => {
    const src = "Need a website for my bakery";
    expect(findExactOriginalQuote(src, "website for my bakery")).toBe(
      "website for my bakery",
    );
  });

  it("returns original casing when matching case-insensitively", () => {
    const src = "Simple Bakery Website";
    expect(findExactOriginalQuote(src, "simple bakery")).toBe("Simple Bakery");
  });

  it("returns original whitespace slice when matching normalized whitespace", () => {
    const src = "bro   oru\nwebsite   venam, simple aayirikkanam";
    expect(findExactOriginalQuote(src, "oru website venam")).toBe(
      "oru\nwebsite   venam",
    );
  });

  it("preserves privacy-masked placeholders verbatim", () => {
    const src = "Send invoice to [EMAIL_1] or call [PHONE_1]";
    expect(findExactOriginalQuote(src, "invoice to [EMAIL_1]")).toBe(
      "invoice to [EMAIL_1]",
    );
  });

  it("returns null for fabricated or empty quotes", () => {
    expect(findExactOriginalQuote("Need a logo", "Deliver by Friday")).toBeNull();
    expect(findExactOriginalQuote("Need a logo", "   ")).toBeNull();
  });
});

describe("hasExplicitExclusionEvidence", () => {
  it("accepts explicit exclusions in English, Manglish, and Hinglish", () => {
    expect(hasExplicitExclusionEvidence("no online payment")).toBe(true);
    expect(hasExplicitExclusionEvidence("don't need a blog")).toBe(true);
    expect(hasExplicitExclusionEvidence("without login")).toBe(true);
    expect(hasExplicitExclusionEvidence("online payment venda")).toBe(true);
    expect(hasExplicitExclusionEvidence("delivery feature nahi chahiye")).toBe(true);
  });

  it("rejects quotes without exclusion language", () => {
    expect(hasExplicitExclusionEvidence("show the bakery menu")).toBe(false);
    expect(hasExplicitExclusionEvidence("oru website venam")).toBe(false);
  });
});

describe("verifyAnalysisResponse", () => {
  it("verifies Manglish request, preserves verbatim quotes, and assigns final IDs", () => {
    const request =
      "bro oru website venam, simple aayirikkanam, fast aayi theerkkanam";

    const result = verifyAnalysisResponse(request, {
      items: [
        {
          ref: "tmp-1",
          title: "Website",
          category: "deliverable",
          status: "confirmed",
          importance: "critical",
          value: "A website",
          quote: "oru website venam",
          scope: "in_scope",
        },
        {
          ref: "tmp-2",
          title: "Simple design",
          category: "design",
          status: "unclear",
          importance: "important",
          value: null,
          quote: "Simple   Aayirikkanam",
          scope: "unknown",
        },
        {
          ref: "tmp-3",
          title: "Fast delivery",
          category: "deadline",
          status: "unclear",
          importance: "critical",
          value: null,
          quote: "fast aayi theerkkanam",
          scope: "unknown",
        },
        {
          ref: "tmp-4",
          title: "Budget",
          category: "budget",
          status: "missing",
          importance: "critical",
          value: null,
          quote: null,
          scope: "unknown",
        },
      ],
      questions: [
        {
          itemRef: "tmp-2",
          text: "What does simple mean for the design?",
          why: "Simple can mean one page or minimal styling.",
          options: ["One page", "Few clean pages"],
        },
        {
          itemRef: "tmp-4",
          text: "What is your budget?",
          why: "Budget shapes scope.",
          options: ["Under ₹10,000", "₹10,000-₹25,000", "Not decided yet"],
        },
      ],
      vagueTerms: [
        { term: "simple", quote: "simple aayirikkanam" },
        { term: "fast", quote: "fast aayi theerkkanam" },
        { term: "modern", quote: "modern look venam" }, // fabricated -> blocked
      ],
    });

    expect(result.items.map((i) => i.id)).toEqual([
      "REQ-1",
      "REQ-2",
      "REQ-3",
      "REQ-4",
    ]);
    // Normalized match returns exact original lowercase substring
    expect(result.items[1].quote).toBe("simple aayirikkanam");
    expect(result.items[3].quote).toBeNull();
    expect(result.items[3].value).toBeNull();
    expect(result.questions.map((q) => ({ id: q.id, itemId: q.itemId }))).toEqual([
      { id: "Q-1", itemId: "REQ-2" },
      { id: "Q-2", itemId: "REQ-4" },
    ]);
    // Internal refs must not leak into public response
    expect("ref" in result.items[0]).toBe(false);
    expect("itemRef" in result.questions[0]).toBe(false);
    expect(result.vagueTerms).toHaveLength(2);
    expect(result.blockedGuesses).toBe(1);
  });

  it("enforces null quote/value on missing items and null value on unclear items", () => {
    const request = "Need a modern website for my cafe";

    const result = verifyAnalysisResponse(request, {
      items: [
        {
          ref: "a",
          title: "Modern design",
          category: "design",
          status: "unclear",
          importance: "important",
          value: "Minimalist dark mode", // guessed -> stripped
          quote: "modern website",
          scope: "unknown",
        },
        {
          ref: "b",
          title: "Deadline",
          category: "deadline",
          status: "missing",
          importance: "critical",
          value: "2 weeks", // guessed -> stripped
          quote: "my cafe", // wrong quote on missing -> stripped
          scope: "unknown",
        },
      ],
      questions: [],
      vagueTerms: [],
    });

    expect(result.items[0].value).toBeNull();
    expect(result.items[1].quote).toBeNull();
    expect(result.items[1].value).toBeNull();
    expect(result.blockedGuesses).toBe(3);
  });

  it("rejects fabricated quotes and removes orphaned questions", () => {
    const request = "Build a mobile app for ordering coffee";

    const result = verifyAnalysisResponse(request, {
      items: [
        {
          ref: "valid",
          title: "Coffee ordering mobile app",
          category: "deliverable",
          status: "confirmed",
          importance: "critical",
          value: "Mobile app for ordering coffee",
          quote: "mobile app for ordering coffee",
          scope: "in_scope",
        },
        {
          ref: "fake",
          title: "Delivery deadline",
          category: "deadline",
          status: "confirmed",
          importance: "critical",
          value: "Next Monday",
          quote: "must launch next Monday", // not in request
          scope: "in_scope",
        },
      ],
      questions: [
        {
          itemRef: "fake",
          text: "Which Monday?",
          why: "Clarify exact date.",
          options: ["Next week", "Week after"],
        },
        {
          itemRef: "nonexistent",
          text: "Should we add push notifications?",
          why: "Affects backend scope.",
          options: ["Yes", "No"],
        },
      ],
      vagueTerms: [],
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe("REQ-1");
    expect(result.questions).toHaveLength(0);
    expect(result.blockedGuesses).toBe(1);
  });

  it("handles duplicate temporary refs deterministically", () => {
    const request = "Need a logo and brand colors";

    const result = verifyAnalysisResponse(request, {
      items: [
        {
          ref: "dup",
          title: "Logo",
          category: "deliverable",
          status: "confirmed",
          importance: "critical",
          value: "Logo design",
          quote: "a logo",
          scope: "in_scope",
        },
        {
          ref: "dup",
          title: "Brand colors",
          category: "design",
          status: "confirmed",
          importance: "important",
          value: "Brand color palette",
          quote: "brand colors",
          scope: "in_scope",
        },
      ],
      questions: [],
      vagueTerms: [],
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].title).toBe("Logo");
    expect(result.blockedGuesses).toBe(1);
  });

  it("requires explicit exclusion evidence for out_of_scope items", () => {
    const request = "Need a website with menu. Online payment nahi chahiye.";

    const result = verifyAnalysisResponse(request, {
      items: [
        {
          ref: "ok-excl",
          title: "Online payment",
          category: "feature",
          status: "confirmed",
          importance: "important",
          value: "Excluded by client",
          quote: "Online payment nahi chahiye",
          scope: "out_of_scope",
        },
        {
          ref: "bad-excl",
          title: "Menu",
          category: "feature",
          status: "confirmed",
          importance: "important",
          value: "Menu excluded",
          quote: "website with menu", // no exclusion wording
          scope: "out_of_scope",
        },
      ],
      questions: [],
      vagueTerms: [],
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].title).toBe("Online payment");
    expect(result.items[0].scope).toBe("out_of_scope");
    expect(result.blockedGuesses).toBe(1);
  });

  it("throws VerificationError for malformed AI output or zero verified items", () => {
    expect(() =>
      verifyAnalysisResponse("Need a logo", { wrong: true }),
    ).toThrow(VerificationError);

    expect(() =>
      verifyAnalysisResponse("Need a logo", {
        items: [
          {
            ref: "i1",
            title: "Website",
            category: "deliverable",
            status: "confirmed",
            importance: "critical",
            value: "Website",
            quote: "not present in request",
            scope: "in_scope",
          },
        ],
        questions: [],
        vagueTerms: [],
      }),
    ).toThrow(VerificationError);
  });
});
