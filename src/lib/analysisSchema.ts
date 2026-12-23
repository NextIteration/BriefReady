import { Type } from "@google/genai";
import { z } from "zod";

export const MAX_REQUEST_LENGTH = 5000;
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
/** Tried in order when the main model is busy or unavailable. Override with GEMINI_FALLBACK_MODELS. */
export const FALLBACK_GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3.6-flash"];

export const PROJECT_TYPES = [
  "website",
  "mobile_app",
  "logo_branding",
  "other",
] as const;

export const STATUSES = ["confirmed", "unclear", "missing"] as const;
export const IMPORTANCES = ["critical", "important", "optional"] as const;
export const CATEGORIES = [
  "deliverable",
  "feature",
  "deadline",
  "budget",
  "content",
  "design",
  "other",
] as const;
export const SCOPES = ["in_scope", "out_of_scope", "unknown"] as const;

export const ProjectTypeSchema = z.enum(PROJECT_TYPES);
export const StatusSchema = z.enum(STATUSES);
export const ImportanceSchema = z.enum(IMPORTANCES);
export const CategorySchema = z.enum(CATEGORIES);
export const ScopeSchema = z.enum(SCOPES);

export const AnalyzeRequestSchema = z.object({
  request: z
    .string({ error: "request must be a string." })
    .refine((val) => val.trim().length > 0, {
      message: "request must not be empty.",
    })
    .refine((val) => val.length <= MAX_REQUEST_LENGTH, {
      message: `request must not exceed ${MAX_REQUEST_LENGTH} characters.`,
    }),
  projectType: ProjectTypeSchema,
});

/**
 * Internal AI response schemas.
 * The model uses temporary `ref` / `itemRef` keys so the backend can assign
 * stable public IDs (REQ-1, Q-1) and remove orphaned questions safely.
 */
export const RawItemSchema = z.object({
  ref: z.string().trim().min(1),
  title: z.string().trim().min(1),
  category: CategorySchema,
  status: StatusSchema,
  importance: ImportanceSchema,
  value: z.string().nullable(),
  quote: z.string().nullable(),
  scope: ScopeSchema,
});

export const RawQuestionSchema = z.object({
  itemRef: z.string().trim().min(1),
  text: z.string().trim().min(1),
  why: z.string().trim().min(1),
  options: z.array(z.string().trim().min(1)).min(2).max(3),
});

export const RawVagueTermSchema = z.object({
  term: z.string().trim().min(1),
  quote: z.string().trim().min(1),
});

export const RawAnalysisSchema = z.object({
  items: z.array(RawItemSchema),
  questions: z.array(RawQuestionSchema),
  vagueTerms: z.array(RawVagueTermSchema),
});

/**
 * Public output schemas matching Member 3's shared contract (src/lib/types.ts).
 * Derived locally from Zod so Member 1 modules do not depend on unmerged branches.
 */
export const ItemSchema = z.object({
  id: z.string().regex(/^REQ-\d+$/),
  title: z.string().min(1),
  category: CategorySchema,
  status: StatusSchema,
  importance: ImportanceSchema,
  value: z.string().nullable(),
  quote: z.string().nullable(),
  scope: ScopeSchema,
});

export const QuestionSchema = z.object({
  id: z.string().regex(/^Q-\d+$/),
  itemId: z.string().regex(/^REQ-\d+$/),
  text: z.string().min(1),
  why: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(3),
});

export const VagueTermSchema = z.object({
  term: z.string().min(1),
  quote: z.string().min(1),
});

export const AnalysisResultSchema = z.object({
  items: z.array(ItemSchema),
  questions: z.array(QuestionSchema),
  vagueTerms: z.array(VagueTermSchema),
  blockedGuesses: z.number().int().nonnegative(),
});

export type ProjectType = z.infer<typeof ProjectTypeSchema>;
export type Status = z.infer<typeof StatusSchema>;
export type Importance = z.infer<typeof ImportanceSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type Scope = z.infer<typeof ScopeSchema>;
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export type RawItem = z.infer<typeof RawItemSchema>;
export type RawQuestion = z.infer<typeof RawQuestionSchema>;
export type RawVagueTerm = z.infer<typeof RawVagueTermSchema>;
export type RawAnalysis = z.infer<typeof RawAnalysisSchema>;

export type Item = z.infer<typeof ItemSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type VagueTerm = z.infer<typeof VagueTermSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

/**
 * Gemini structured JSON output schema passed to @google/genai.
 * Deliberately excludes `blockedGuesses` (computed deterministically in backend code).
 */
export const GEMINI_RESPONSE_JSON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          ref: { type: Type.STRING },
          title: { type: Type.STRING },
          category: { type: Type.STRING, enum: [...CATEGORIES] },
          status: { type: Type.STRING, enum: [...STATUSES] },
          importance: { type: Type.STRING, enum: [...IMPORTANCES] },
          value: { type: Type.STRING, nullable: true },
          quote: { type: Type.STRING, nullable: true },
          scope: { type: Type.STRING, enum: [...SCOPES] },
        },
        required: [
          "ref",
          "title",
          "category",
          "status",
          "importance",
          "value",
          "quote",
          "scope",
        ],
      },
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          itemRef: { type: Type.STRING },
          text: { type: Type.STRING },
          why: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            minItems: 2,
            maxItems: 3,
          },
        },
        required: ["itemRef", "text", "why", "options"],
      },
    },
    vagueTerms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          quote: { type: Type.STRING },
        },
        required: ["term", "quote"],
      },
    },
  },
  required: ["items", "questions", "vagueTerms"],
} as const;
