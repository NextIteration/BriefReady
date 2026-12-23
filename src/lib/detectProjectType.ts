/**
 * Guesses the project type from the client's own words, so the user does not
 * have to pick it. The AI is told this is only a guess, and asks the client
 * when the request does not say what to make.
 */

import type { ProjectType } from "@/types/brief";

const PATTERNS: [ProjectType, RegExp][] = [
  ["website", /\b(web ?-?sites?|web ?pages?|sites?|landing page|e-?commerce|online store)\b/i],
  ["mobile_app", /\b(apps?|android|ios|iphone|play ?store)\b/i],
  ["logo_branding", /\b(logos?|branding|brand kit|visiting cards?)\b/i],
];

/** The kind of work mentioned first wins: "a logo for our app" is logo work. */
export function detectProjectType(text: string): ProjectType {
  let best: { type: ProjectType; at: number } | null = null;
  for (const [type, pattern] of PATTERNS) {
    const at = text.search(pattern);
    if (at >= 0 && (!best || at < best.at)) best = { type, at };
  }
  return best?.type ?? "other";
}
