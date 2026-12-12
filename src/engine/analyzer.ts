import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, type Part } from '@google/genai';
import {
  buildCreativeAnalysisPrompt,
  CREATIVE_ANALYSIS_RESPONSE_SCHEMA,
  CREATIVE_ANALYSIS_SYSTEM_INSTRUCTION,
} from './prompt.ts';
import type { CreativeAnalysisRequest, CreativeAnalysisResult } from './types.ts';
import {
  buildInsufficientEvidenceResult,
  getMissingEvidenceAssessment,
  validateAndNormalizeAnalysisOutput,
} from './validator.ts';

export const GEMINI_CREATIVE_MODEL = 'gemini-4-hydrogen';
const INLINE_MEDIA_THRESHOLD_BYTES = 14 * 1024 * 1024; // Use Files API above 14 MB

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error(
      'GEMINI_API_KEY is not configured in the server environment.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function waitForFileActive(
  ai: GoogleGenAI,
  fileName: string,
  timeoutMs = 60_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const fileInfo = await ai.files.get({ name: fileName });
    if (fileInfo.state === 'ACTIVE') {
      return;
    }
    if (fileInfo.state === 'FAILED') {
      throw new Error(
        `Gemini media processing failed for ${fileName}${
          fileInfo.error?.message ? `: ${fileInfo.error.message}` : '.'
        }`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error('Timed out waiting for uploaded video to become active for analysis.');
}

function extractErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const obj = err as { status?: unknown; code?: unknown; message?: unknown };
  if (typeof obj.status === 'number') return obj.status;
  if (typeof obj.code === 'number') return obj.code;
  if (typeof obj.message === 'string') {
    try {
      const parsed = JSON.parse(obj.message) as { error?: { code?: unknown } };
      if (typeof parsed?.error?.code === 'number') {
        return parsed.error.code;
      }
    } catch {
      // Not JSON
    }
  }
  return undefined;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const status = extractErrorStatus(err) ?? 500;
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as {
        error?: { message?: string; status?: string; code?: number };
      };
      if (parsed?.error?.message) {
        return {
          status: typeof parsed.error.code === 'number' ? parsed.error.code : status,
          message: parsed.error.message,
        };
      }
    } catch {
      // Plain text message
    }
    return { status, message: err.message };
  }
  return { status, message: 'Unexpected analysis error.' };
}

function isTransientError(err: unknown): boolean {
  const status = extractErrorStatus(err);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('timeout') ||
    msg.includes('econnreset')
  );
}

async function generateWithRetry(
  ai: GoogleGenAI,
  parts: Part[],
  maxAttempts = 3,
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent({
        model: GEMINI_CREATIVE_MODEL,
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction: CREATIVE_ANALYSIS_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: CREATIVE_ANALYSIS_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        },
      });
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientError(err)) {
        const delayMs = 1500 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export async function analyzeCreative(
  req: CreativeAnalysisRequest,
): Promise<CreativeAnalysisResult> {
  const assessment = getMissingEvidenceAssessment(req);

  if (!assessment.hasAnyCreativeContent) {
    return buildInsufficientEvidenceResult(
      req,
      [
        'No advertisement copy, headline, description, call to action, or media asset was supplied.',
        ...assessment.missingCampaignFields.map(
          (field) => `Missing campaign context field: ${field}.`,
        ),
      ],
      [
        ...assessment.missingCreativeAssets.map((asset) => `Provide ${asset}.`),
        ...assessment.missingCampaignFields.map(
          (field) => `Supply ${field.replace(/_/g, ' ')}.`,
        ),
      ],
    );
  }

  const ai = createGeminiClient();
  const promptText = buildCreativeAnalysisPrompt(req);
  const parts: Part[] = [];

  let uploadedFileName: string | null = null;
  let tempFilePath: string | null = null;

  try {
    if (req.media) {
      const estimatedBytes =
        req.media.size_bytes ?? Math.floor((req.media.data_base64.length * 3) / 4);

      if (estimatedBytes <= INLINE_MEDIA_THRESHOLD_BYTES) {
        parts.push({
          inlineData: {
            mimeType: req.media.mime_type,
            data: req.media.data_base64,
          },
        });
      } else {
        const ext = req.media.mime_type.split('/')[1] || 'bin';
        tempFilePath = path.join(
          os.tmpdir(),
          `creative-engine-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`,
        );
        await fs.writeFile(tempFilePath, Buffer.from(req.media.data_base64, 'base64'));
        const uploaded = await ai.files.upload({
          file: tempFilePath,
          config: { mimeType: req.media.mime_type },
        });
        if (!uploaded.name || !uploaded.uri) {
          throw new Error('Failed to upload media file to Gemini Files API.');
        }
        uploadedFileName = uploaded.name;
        await waitForFileActive(ai, uploadedFileName);
        parts.push({
          fileData: {
            fileUri: uploaded.uri,
            mimeType: req.media.mime_type,
          },
        });
      }
    }

    parts.push({ text: promptText });

    const response = await generateWithRetry(ai, parts);

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Gemini returned an empty response payload.');
    }

    return validateAndNormalizeAnalysisOutput(rawText, req);
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => undefined);
    }
    if (uploadedFileName) {
      await ai.files.delete({ name: uploadedFileName }).catch(() => undefined);
    }
  }
}
