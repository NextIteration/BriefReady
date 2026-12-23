import { describe, expect, it, vi } from "vitest";
import {
  createAnalyzeHandler,
  type ApiRequest,
  type ApiResponse,
} from "../api/analyze";
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODELS,
  MAX_REQUEST_LENGTH,
} from "../src/lib/analysisSchema";

function createMockReq(
  method: string,
  body?: unknown,
): ApiRequest {
  return {
    method,
    body,
    headers: {},
  } as ApiRequest;
}

function createMockRes() {
  let statusCode = 200;
  let jsonBody: unknown;
  const headers: Record<string, string> = {};

  const res = {
    setHeader(name: string, value: string) {
      headers[name] = value;
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      jsonBody = payload;
    },
    end(payload?: string) {
      if (payload) {
        jsonBody = JSON.parse(payload);
      }
      return res;
    },
  } as unknown as ApiResponse;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody as Record<string, unknown>,
    getHeader: (name: string) => headers[name],
  };
}

const VALID_MOCK_AI_JSON = JSON.stringify({
  items: [
    {
      ref: "i1",
      title: "Website for the bakery",
      category: "deliverable",
      status: "confirmed",
      importance: "critical",
      value: "A website for the bakery",
      quote: "oru website venam",
      scope: "in_scope",
    },
    {
      ref: "i2",
      title: "Simple design",
      category: "design",
      status: "unclear",
      importance: "important",
      value: null,
      quote: "simple aayirikkanam",
      scope: "unknown",
    },
    {
      ref: "i3",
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
      itemRef: "i2",
      text: "What does simple mean for the design?",
      why: "Simple can mean one page or minimal styling.",
      options: ["One page", "A few clean pages"],
    },
    {
      itemRef: "i3",
      text: "What budget do you have in mind?",
      why: "Budget shapes scope and features.",
      options: ["Fixed amount", "Range", "Not decided yet"],
    },
  ],
  vagueTerms: [{ term: "simple", quote: "simple aayirikkanam" }],
});

describe("POST /api/analyze", () => {
  it("rejects non-POST methods with 405", async () => {
    const handler = createAnalyzeHandler({ getApiKey: () => "test-key" });
    const { res, getStatus, getHeader } = createMockRes();

    await handler(createMockReq("GET"), res);

    expect(getStatus()).toBe(405);
    expect(getHeader("Allow")).toBe("POST");
  });

  it("rejects invalid JSON body with 400", async () => {
    const handler = createAnalyzeHandler({ getApiKey: () => "test-key" });
    const { res, getStatus } = createMockRes();

    await handler(createMockReq("POST", "{not-json"), res);

    expect(getStatus()).toBe(400);
  });

  it("rejects empty request, oversized request, and invalid projectType", async () => {
    const generateContent = vi.fn();
    const handler = createAnalyzeHandler({
      getApiKey: () => "test-key",
      generateContent,
    });

    const r1 = createMockRes();
    await handler(
      createMockReq("POST", { request: "   ", projectType: "website" }),
      r1.res,
    );
    expect(r1.getStatus()).toBe(400);

    const r2 = createMockRes();
    await handler(
      createMockReq("POST", {
        request: "a".repeat(MAX_REQUEST_LENGTH + 1),
        projectType: "website",
      }),
      r2.res,
    );
    expect(r2.getStatus()).toBe(400);

    const r3 = createMockRes();
    await handler(
      createMockReq("POST", {
        request: "Need a site",
        projectType: "desktop_app",
      }),
      r3.res,
    );
    expect(r3.getStatus()).toBe(400);

    expect(generateContent).not.toHaveBeenCalled();
  });

  it("returns 500 when GEMINI_API_KEY is missing", async () => {
    const handler = createAnalyzeHandler({ getApiKey: () => undefined });
    const { res, getStatus, getBody } = createMockRes();

    await handler(
      createMockReq("POST", { request: "Need a logo", projectType: "logo_branding" }),
      res,
    );

    expect(getStatus()).toBe(500);
    expect(getBody().error).toBeDefined();
  });

  it("makes one call using default model gemini-3.5-flash-lite and returns verified AnalysisResult", async () => {
    const generateContent = vi.fn().mockResolvedValue(VALID_MOCK_AI_JSON);
    const handler = createAnalyzeHandler({
      getApiKey: () => "test-key",
      getModel: () => undefined,
      generateContent,
    });
    const { res, getStatus, getBody } = createMockRes();

    await handler(
      createMockReq("POST", {
        request: "bro oru website venam, simple aayirikkanam, fast aayi theerkkanam",
        projectType: "website",
      }),
      res,
    );

    expect(getStatus()).toBe(200);
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0][0].model).toBe(DEFAULT_GEMINI_MODEL);
    expect(getBody()).toMatchObject({
      blockedGuesses: 0,
      vagueTerms: [{ term: "simple", quote: "simple aayirikkanam" }],
    });
    expect(Array.isArray(getBody().items)).toBe(true);
    expect(Array.isArray(getBody().questions)).toBe(true);
  });

  it("respects optional GEMINI_MODEL override", async () => {
    const generateContent = vi.fn().mockResolvedValue(VALID_MOCK_AI_JSON);
    const handler = createAnalyzeHandler({
      getApiKey: () => "test-key",
      getModel: () => "gemini-custom-flash",
      generateContent,
    });
    const { res, getStatus } = createMockRes();

    await handler(
      createMockReq("POST", {
        request: "bro oru website venam, simple aayirikkanam",
        projectType: "website",
      }),
      res,
    );

    expect(getStatus()).toBe(200);
    expect(generateContent.mock.calls[0][0].model).toBe("gemini-custom-flash");
  });

  it("tries a backup model when the main one is busy", async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("overloaded"), { status: 503 }))
      .mockResolvedValue(VALID_MOCK_AI_JSON);
    const handler = createAnalyzeHandler({
      getApiKey: () => "test-key",
      getModel: () => undefined,
      getFallbackModels: () => undefined,
      generateContent,
    });
    const { res, getStatus, getHeader } = createMockRes();

    await handler(
      createMockReq("POST", { request: "bro oru website venam", projectType: "website" }),
      res,
    );

    expect(getStatus()).toBe(200);
    expect(generateContent.mock.calls.map((call) => call[0].model)).toEqual([
      DEFAULT_GEMINI_MODEL,
      FALLBACK_GEMINI_MODELS[0],
    ]);
    expect(getHeader("X-Gemini-Model")).toBe(FALLBACK_GEMINI_MODELS[0]);
  });

  it("does not try other models when the key is rejected", async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("API key not valid"), { status: 400 }));
    const handler = createAnalyzeHandler({ getApiKey: () => "bad-key", generateContent });
    const { res, getStatus } = createMockRes();

    await handler(
      createMockReq("POST", { request: "Need a site", projectType: "website" }),
      res,
    );

    expect(getStatus()).toBe(502);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it("returns 429 after every model is rate limited", async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("Quota exceeded"), { status: 429 }));
    const handler = createAnalyzeHandler({
      getApiKey: () => "secret-key-should-not-leak",
      generateContent,
    });
    const { res, getStatus, getBody } = createMockRes();

    await handler(
      createMockReq("POST", { request: "Need a site", projectType: "website" }),
      res,
    );

    expect(getStatus()).toBe(429);
    expect(generateContent).toHaveBeenCalledTimes(1 + FALLBACK_GEMINI_MODELS.length);
    expect(JSON.stringify(getBody())).not.toContain("secret-key-should-not-leak");
  });

  it("maps timeouts to 504 and service unavailable to 503", async () => {
    const timeoutGen = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("aborted"), { name: "AbortError" }));
    const h1 = createAnalyzeHandler({
      getApiKey: () => "test-key",
      generateContent: timeoutGen,
    });
    const r1 = createMockRes();
    await h1(
      createMockReq("POST", { request: "Need a site", projectType: "website" }),
      r1.res,
    );
    expect(r1.getStatus()).toBe(504);

    const unavailableGen = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("Unavailable"), { status: 503 }));
    const h2 = createAnalyzeHandler({
      getApiKey: () => "test-key",
      generateContent: unavailableGen,
    });
    const r2 = createMockRes();
    await h2(
      createMockReq("POST", { request: "Need a site", projectType: "website" }),
      r2.res,
    );
    expect(r2.getStatus()).toBe(503);
  });

  it("returns 502 on invalid JSON or schema mismatch from AI", async () => {
    const h1 = createAnalyzeHandler({
      getApiKey: () => "test-key",
      generateContent: vi.fn().mockResolvedValue("not valid json"),
    });
    const r1 = createMockRes();
    await h1(
      createMockReq("POST", { request: "Need a site", projectType: "website" }),
      r1.res,
    );
    expect(r1.getStatus()).toBe(502);

    const h2 = createAnalyzeHandler({
      getApiKey: () => "test-key",
      generateContent: vi.fn().mockResolvedValue(JSON.stringify({ items: "bad" })),
    });
    const r2 = createMockRes();
    await h2(
      createMockReq("POST", { request: "Need a site", projectType: "website" }),
      r2.res,
    );
    expect(r2.getStatus()).toBe(502);
  });

  it("returns 422 when evidence verification rejects all items", async () => {
    const handler = createAnalyzeHandler({
      getApiKey: () => "test-key",
      generateContent: vi.fn().mockResolvedValue(
        JSON.stringify({
          items: [
            {
              ref: "i1",
              title: "Invented feature",
              category: "feature",
              status: "confirmed",
              importance: "important",
              value: "Stripe checkout",
              quote: "integrate Stripe checkout",
              scope: "in_scope",
            },
          ],
          questions: [],
          vagueTerms: [],
        }),
      ),
    });
    const { res, getStatus } = createMockRes();

    await handler(
      createMockReq("POST", {
        request: "I just need a simple portfolio page",
        projectType: "website",
      }),
      res,
    );

    expect(getStatus()).toBe(422);
  });
});
