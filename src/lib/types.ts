/**
 * BriefReady shared data contract (owner: Member 3).
 *
 * Everyone imports from this file. Do not rename or remove a field without
 * telling the whole team first, because the AI output, the readiness rules,
 * the screens and the saved projects all depend on these names.
 */

export type Status = "confirmed" | "unclear" | "missing";
export type Importance = "critical" | "important" | "optional";
export type Category =
  | "deliverable"
  | "feature"
  | "deadline"
  | "budget"
  | "content"
  | "design"
  | "other";
export type Scope = "in_scope" | "out_of_scope" | "unknown";
export type ProjectType = "website" | "mobile_app" | "logo_branding" | "other";

/** One requirement found in the client's request. */
export type Item = {
  id: string; // "REQ-1": set in code, never reused
  title: string; // English, e.g. "Online ordering"
  category: Category;
  status: Status;
  importance: Importance;
  value: string | null; // e.g. "Cash on delivery"; null when unknown
  quote: string | null; // client's exact words; null when missing
  scope: Scope;
};

/** One question to ask the client. */
export type Question = {
  id: string; // "Q-1"
  itemId: string; // the item it resolves
  text: string;
  why: string; // why this matters
  options: string[]; // 2-3 possible meanings; the UI adds "Other"
};

/** A vague word the client used, e.g. "simple" or "fast". */
export type VagueTerm = { term: string; quote: string };

/** What POST /api/analyze returns. */
export type AnalysisResult = {
  items: Item[];
  questions: Question[];
  vagueTerms: VagueTerm[];
  blockedGuesses: number; // AI claims rejected by the quote check
};

/** What we save in the browser. */
export type Project = AnalysisResult & {
  id: string;
  title: string; // short name for the Recent list
  createdAt: string; // ISO date
  updatedAt: string; // ISO date
  projectType: ProjectType;
  request: string; // original pasted text
  checklistDone: string[]; // ids of ticked checklist rows
};
