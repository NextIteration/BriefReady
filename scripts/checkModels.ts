/**
 * Checks that the main and backup Gemini models really answer with your key.
 *
 *   PowerShell:  $env:GEMINI_API_KEY="..."; npm run check-models
 *   (or put GEMINI_API_KEY in .env.local, which git ignores)
 *
 * Makes one small request per model. The key is never printed.
 */

import { GoogleGenAI } from "@google/genai";
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODELS,
  GEMINI_RESPONSE_JSON_SCHEMA,
  RawAnalysisSchema,
} from "../src/lib/analysisSchema.ts";
import { SYSTEM_PROMPT, buildAnalysisUserPrompt } from "../src/lib/prompt.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local: the key can come from the environment
}

const apiKey = process.env.GEMINI_API_KEY?.trim();
if (!apiKey) {
  console.error("Set GEMINI_API_KEY first (in this terminal or in .env.local).");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey });
const prompt = buildAnalysisUserPrompt("bro oru website venam, simple aayirikkanam", "website");

for (const model of [DEFAULT_GEMINI_MODEL, ...FALLBACK_GEMINI_MODELS]) {
  const started = Date.now();
  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema: GEMINI_RESPONSE_JSON_SCHEMA,
        temperature: 0.1,
        abortSignal: AbortSignal.timeout(20_000),
      },
    });
    RawAnalysisSchema.parse(JSON.parse(response.text ?? ""));
    console.log(`OK      ${model}  (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  } catch (error) {
    const { status, message } = error as { status?: number; message?: string };
    const reason = String(message).replaceAll(apiKey, "[key]").slice(0, 160);
    console.log(`FAILED  ${model}  ${status ?? ""} ${reason}`);
    process.exitCode = 1;
  }
}
