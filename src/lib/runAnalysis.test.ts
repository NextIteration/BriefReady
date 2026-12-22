import { describe, expect, it, vi } from "vitest";
import { EXAMPLES } from "@/data/examples";
import { EXAMPLE_PRESETS } from "@/data/mockSamples";
import { AnalysisFailure, restoreAnalysis, runAnalysis } from "./runAnalysis";
import { maskSensitiveInfo } from "./mask";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const example = EXAMPLES[0];

describe("runAnalysis (real call with mocked server)", () => {
  it("sends masked text, never the raw phone or email", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const sent = JSON.parse(String(init?.body));
      expect(sent.request).not.toContain("98450 12345");
      expect(sent.request).not.toContain("hello@studio.in");
      expect(sent.request).toContain("[PHONE_1]");
      expect(sent.request).toContain("[EMAIL_1]");
      return jsonResponse(200, example.result);
    });
    const text = "We need a website. Call +91 98450 12345 or mail hello@studio.in";
    await runAnalysis(text, "website", fetchMock as unknown as typeof fetch).catch(() => {});
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("converts a good reply into a non-simulated review", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, example.result));
    const review = await runAnalysis(example.request, example.projectType, fetchMock as unknown as typeof fetch);
    expect(review.isSimulated).toBe(false);
    expect(review.requirements.length).toBe(example.result.items.length);
    expect(fetchMock).toHaveBeenCalledWith("/api/analyze", expect.objectContaining({ method: "POST" }));
  });

  it("restores masked values in the returned text", () => {
    const { maskedText, replacements } = maskSensitiveInfo("Mail hello@studio.in please");
    expect(maskedText).toContain("[EMAIL_1]");
    const restored = restoreAnalysis(
      {
        items: [
          {
            id: "REQ-1",
            title: "Contact [EMAIL_1]",
            value: "[EMAIL_1]",
            status: "confirmed",
            importance: "important",
            category: "other",
            scope: "in_scope",
            quote: "Mail [EMAIL_1]",
          },
        ],
        questions: [],
        vagueTerms: [],
        blockedGuesses: [],
      } as never,
      replacements,
    );
    expect(restored.items[0].quote).toBe("Mail hello@studio.in");
    expect(restored.items[0].value).toBe("hello@studio.in");
  });

  it("falls back to a labelled saved example when the AI is busy (429)", async () => {
    const preset = EXAMPLE_PRESETS[0];
    const fetchMock = vi.fn(async () => jsonResponse(429, { error: "rate limited" }));
    const review = await runAnalysis(preset.requestText, preset.projectType, fetchMock as unknown as typeof fetch);
    expect(review.isSimulated).toBe(true);
    expect(review.simulationNotice).toMatch(/Saved example/);
  });

  it("falls back for the m3 examples too when the network is down", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const review = await runAnalysis(example.request, example.projectType, fetchMock as unknown as typeof fetch);
    expect(review.isSimulated).toBe(true);
  });

  it("never invents results for custom text: shows a clear error", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(503, { error: "down" }));
    await expect(
      runAnalysis("A brand new custom request nobody pre-analysed.", "website", fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("maps 429 and 422 to clear messages, and does not fall back on a rejected request", async () => {
    const busy = vi.fn(async () => jsonResponse(429, { error: "x" }));
    await expect(runAnalysis("Custom text here for busy.", "website", busy as unknown as typeof fetch)).rejects.toMatchObject({
      kind: "busy",
    });
    const preset = EXAMPLE_PRESETS[0];
    const rejected = vi.fn(async () => jsonResponse(422, { error: "no evidence" }));
    await expect(
      runAnalysis(preset.requestText, preset.projectType, rejected as unknown as typeof fetch),
    ).rejects.toBeInstanceOf(AnalysisFailure);
  });

  it("discards a reply that does not match the contract", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { hello: "world" }));
    await expect(
      runAnalysis("Custom text for a bad reply.", "website", fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: "invalid" });
  });
});
