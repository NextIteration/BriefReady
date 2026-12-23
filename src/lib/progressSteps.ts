/**
 * Which step to show while the AI works.
 * The steps move on a timer, but the last one has no end: only the real
 * response removes it, so the screen never says "done" early.
 */

export const PROGRESS_STEPS = [
  "Hiding phone numbers and emails",
  "Reading the request",
  "Checking every quote",
  "Building your brief",
] as const;

/** When each step starts, in milliseconds after pressing the button. */
export const STEP_STARTS_MS = [0, 1_000, 3_500, 6_000] as const;

export const SLOW_AFTER_MS = 15_000;
export const SLOW_MESSAGE = "Still working, long messages take a bit longer.";

export function progressAt(elapsedMs: number): { step: number; slow: boolean } {
  let step = 0;
  STEP_STARTS_MS.forEach((start, index) => {
    if (elapsedMs >= start) step = index;
  });
  return { step, slow: elapsedMs > SLOW_AFTER_MS };
}
