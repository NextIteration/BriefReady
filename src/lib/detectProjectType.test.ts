import { describe, expect, it } from "vitest";
import cases from "@/data/evalRequests.json";
import { EXAMPLE_PRESETS } from "@/data/mockSamples";
import { detectProjectType } from "./detectProjectType";

describe("project type from the request", () => {
  it("matches every labelled eval request", () => {
    for (const testCase of cases) {
      expect(detectProjectType(testCase.request), testCase.id).toBe(testCase.projectType);
    }
  });

  it("matches the example buttons", () => {
    for (const preset of EXAMPLE_PRESETS) {
      expect(detectProjectType(preset.requestText), preset.id).toBe(preset.projectType);
    }
  });

  it("says other when the request does not say, and ignores WhatsApp", () => {
    expect(detectProjectType("Send it on WhatsApp by Friday")).toBe("other");
  });
});
