import { GoogleGenAI } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    throw new GeminiConfigError(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to enable AI reasoning, search, and voice synthesis.'
    );
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = key;
  }
  return cachedClient;
}

export class GeminiConfigError extends Error {
  code = 'MISSING_KEY';
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export interface FormattedApiError {
  status: number;
  code: 'MISSING_KEY' | 'AUTH_ERROR' | 'QUOTA_EXHAUSTED' | 'MODEL_NOT_FOUND' | 'BAD_REQUEST' | 'UPSTREAM_ERROR';
  message: string;
  retryable: boolean;
}

let searchQuotaCooldownUntil = 0;

export function isSearchQuotaCooldownActive(): boolean {
  return Date.now() < searchQuotaCooldownUntil;
}

export function markSearchQuotaCooldown(durationMs = 180_000): void {
  searchQuotaCooldownUntil = Date.now() + durationMs;
}

export function clearSearchQuotaCooldown(): void {
  searchQuotaCooldownUntil = 0;
}

export function formatGeminiError(err: unknown, options?: { silent?: boolean }): FormattedApiError {
  if (err instanceof GeminiConfigError) {
    return {
      status: 503,
      code: 'MISSING_KEY',
      message: err.message,
      retryable: false,
    };
  }

  const rawMsg = err instanceof Error ? err.message : String(err);
  if (!options?.silent) {
    console.error('[KALAM AI Gemini Error]:', rawMsg.slice(0, 400));
  }
  const lower = rawMsg.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('401')) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message: 'The configured Gemini API key could not be authenticated. Please verify it in Settings > Secrets.',
      retryable: false,
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      message: 'AI service quota has been reached temporarily. Please wait a moment and try again, or check your quota in Settings > Secrets.',
      retryable: true,
    };
  }

  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message: 'The requested AI model endpoint is currently unavailable. Please try again shortly.',
      retryable: true,
    };
  }

  if (lower.includes('400') || lower.includes('invalid argument')) {
    return {
      status: 400,
      code: 'BAD_REQUEST',
      message: 'The request could not be processed. Please check your input or attachment format and try again.',
      retryable: false,
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Unable to reach the AI service right now. Please check your connection and retry.',
    retryable: true,
  };
}
