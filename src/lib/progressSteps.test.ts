import { describe, expect, it } from "vitest";
import { PROGRESS_STEPS, progressAt } from "./progressSteps";

describe("progress steps", () => {
  it("moves through the first steps on a timer", () => {
    expect([0, 999, 1_000, 3_500, 6_000].map((ms) => progressAt(ms).step)).toEqual([0, 0, 1, 2, 3]);
  });

  it("stays on the last step however long the reply takes", () => {
    expect(progressAt(10 * 60_000).step).toBe(PROGRESS_STEPS.length - 1);
  });

  it("says it is still working only after 15 seconds", () => {
    expect(progressAt(15_000).slow).toBe(false);
    expect(progressAt(15_001).slow).toBe(true);
  });
});
