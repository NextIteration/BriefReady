import type { AnalysisResult, ProjectType } from "@/lib/types";
import bakery from "./examples/bakery.json";
import portfolio from "./examples/portfolio.json";
import gymapp from "./examples/gymapp.json";

/** A ready-made request with a saved analysis, in the shared data shape. */
export type Example = {
  label: string;
  projectType: ProjectType;
  request: string;
  result: AnalysisResult;
};

/** English, Manglish and Hinglish examples (Member 3 data). */
export const EXAMPLES: Example[] = [
  portfolio as Example,
  bakery as Example,
  gymapp as Example,
];
