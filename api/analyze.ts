import type { IncomingMessage, ServerResponse } from "node:http";
import { GoogleGenAI } from "@google/genai";
import {
  AnalyzeRequestSchema,
  DEFAULT_GEMINI_MODEL,
  GEMINI_RESPONSE_JSON_SCHEMA,
  RawAnalysisSchema,
} from "../src/lib/analysisSchema.js";
import { buildAnalysisUserPrompt, SYSTEM_PROMPT } from "../src/lib/prompt.js";
import { VerificationError, verifyAnalysisResponse } from "../src/lib/verify.js";

const GEMINI_TIMEOUT_MS = 25_000;

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (body: unknown) => void;
}

export interface GenerateAnalysisParams {
  model: string;
  systemInstruction: string;
  prompt: string;
  signal: AbortSignal;
}

export interface AnalyzeHandlerDeps {
  getApiKey?: () => string | undefined;
  getModel?: () => string | undefined;
  generateContent?: (params: GenerateAnalysisParams) => Promise<string | undefined>;
  timeoutMs?: number;
}

function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  if (typeof res.status === "function" && typeof res.json === "function") {
    const statusRes = res.status(statusCode);
    if (typeof statusRes.json === "function") {
      statusRes.json(payload);
      return;
    }
  }

  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: ApiRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      return JSON.parse(req.body);
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf-8").trim();
  if (!raw) {
    throw new SyntaxError("Empty request body");
  }
  return JSON.parse(raw);
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const err = error as {
    name?: string;
    status?: number;
    code?: string | number;
    message?: string;
  };

  const name = err?.name ?? "";
  const status = typeof err?.status === "number" ? err.status : undefined;
  const code = String(err?.code ?? "");
  const message = String(err?.message ?? "");

  if (
    name === "AbortError" ||
    name === "TimeoutError" ||
    code === "DEADLINE_EXCEEDED" ||
    status === 504 ||
    /abort|timeout|deadline/i.test(message)
  ) {
    return {
      status: 504,
      message: "Analysis timed out. Please try again.",
    };
  }

  if (
    status === 429 ||
    code === "429" ||
    code === "RESOURCE_EXHAUSTED" ||
    /rate limit|quota|resource_exhausted|429/i.test(message)
  ) {
    return {
      status: 429,
      message: "AI service rate limit reached. Please try again shortly.",
    };
  }

  if (
    status === 503 ||
    code === "503" ||
    code === "UNAVAILABLE" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    /unavailable|overloaded|503|network/i.test(message)
  ) {
    return {
      status: 503,
      message: "AI service is temporarily unavailable. Please try again later.",
    };
  }

  return {
    status: 502,
    message: "AI analysis service failed to process the request.",
  };
}

function defaultGenerateContent(apiKey: string) {
  const ai = new GoogleGenAI({ apiKey });

  return async (params: GenerateAnalysisParams): Promise<string | undefined> => {
    const response = await ai.models.generateContent({
      model: params.model,
      contents: params.prompt,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: "application/json",
        responseJsonSchema: GEMINI_RESPONSE_JSON_SCHEMA,
        temperature: 0.1,
        abortSignal: params.signal,
      },
    });

    return response.text;
  };
}

export function createAnalyzeHandler(deps: AnalyzeHandlerDeps = {}) {
  const getApiKey = deps.getApiKey ?? (() => process.env.GEMINI_API_KEY);
  const getModel = deps.getModel ?? (() => process.env.GEMINI_MODEL);
  const timeoutMs = deps.timeoutMs ?? GEMINI_TIMEOUT_MS;

  return async function analyzeHandler(
    req: ApiRequest,
    res: ApiResponse,
  ): Promise<void> {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      sendJson(res, 405, { error: "Method not allowed. Use POST." });
      return;
    }

    let body: unknown;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { error: "Request body must be valid JSON." });
      return;
    }

    const parsedRequest = AnalyzeRequestSchema.safeParse(body);
    if (!parsedRequest.success) {
      const firstIssue =
        parsedRequest.error.issues[0]?.message ?? "Invalid request payload.";
      sendJson(res, 400, { error: firstIssue });
      return;
    }

    const apiKey = getApiKey()?.trim();
    if (!apiKey) {
      sendJson(res, 500, {
        error: "Server configuration error: Gemini API key is not configured.",
      });
      return;
    }

    const configuredModel = getModel()?.trim();
    const model = configuredModel || DEFAULT_GEMINI_MODEL;
    const { request, projectType } = parsedRequest.data;
    const prompt = buildAnalysisUserPrompt(request, projectType);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let rawText: string | undefined;
    try {
      const generate = deps.generateContent ?? defaultGenerateContent(apiKey);
      rawText = await generate({
        model,
        systemInstruction: SYSTEM_PROMPT,
        prompt,
        signal: controller.signal,
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      sendJson(res, mapped.status, { error: mapped.message });
      return;
    } finally {
      clearTimeout(timer);
    }

    if (!rawText || !rawText.trim()) {
      sendJson(res, 502, {
        error: "AI service returned an empty response.",
      });
      return;
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawText);
    } catch {
      sendJson(res, 502, {
        error: "AI service returned invalid JSON.",
      });
      return;
    }

    const rawSchemaCheck = RawAnalysisSchema.safeParse(rawJson);
    if (!rawSchemaCheck.success) {
      sendJson(res, 502, {
        error: "AI response did not match the required structure.",
      });
      return;
    }

    try {
      const verified = verifyAnalysisResponse(request, rawSchemaCheck.data);
      sendJson(res, 200, verified);
    } catch (error) {
      if (error instanceof VerificationError) {
        sendJson(res, 422, { error: error.message });
        return;
      }
      sendJson(res, 500, {
        error: "Failed to validate analysis output.",
      });
    }
  };
}

export default createAnalyzeHandler();
