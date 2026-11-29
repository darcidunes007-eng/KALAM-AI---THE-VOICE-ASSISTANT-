import type { Express, Request, Response, NextFunction } from 'express';
import { Modality } from '@google/genai';
import {
  getGeminiClient,
  isGeminiConfigured,
  formatGeminiError,
  isSearchQuotaCooldownActive,
  markSearchQuotaCooldown,
} from './geminiClient.ts';
import { runCitizenOrchestrator } from './orchestrator.ts';
import { getApiSetuCatalog, isApiSetuConfigured, VERIFIED_PORTAL_DIRECTORY } from './apiSetu.ts';
import { getLanguageByCode } from '../src/core/languages.ts';
import { classifyOfficialDomain, extractDomain, isSafeHttpUrl } from '../src/core/problemAnalyzer.ts';

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/mp4',
]);

interface RateBucket {
  timestamps: number[];
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = buckets.get(ip) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
    if (bucket.timestamps.length >= maxRequests) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many requests in a short window. Please pause for a few seconds and try again.',
        retryable: true,
      });
      return;
    }
    bucket.timestamps.push(now);
    buckets.set(ip, bucket);
    next();
  };
}

interface HubUpdateItem {
  title: string;
  description: string;
  date: string;
  organisation: string;
  region: 'India' | 'Tamil Nadu';
  category: string;
  url: string;
  domain: string;
}

interface HubCacheEntry {
  expiresAt: number;
  retrievedAt: string;
  updates: HubUpdateItem[];
  notice?: string;
}

const hubCache = new Map<string, HubCacheEntry>();
let ttsCooldownUntil = 0;

function extractJsonArray(raw: string): unknown[] {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return [];
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function registerApiRoutes(app: Express): void {
  const aiLimiter = createRateLimiter(30, 60_000);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      geminiConfigured: isGeminiConfigured(),
      apiSetuConfigured: isApiSetuConfigured(),
      models: {
        reasoning: 'gemini-4-hydrogen',
        tts: 'gemini-3.8-flash-lite-tts',
        transcription: 'gemini-3.5-transcribe',
        live: 'gemini-3.8-live',
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/apisetu/status', (_req: Request, res: Response) => {
    res.json({
      apiSetu: getApiSetuCatalog(),
      portals: VERIFIED_PORTAL_DIRECTORY,
    });
  });

  app.post('/api/assistant/turn', aiLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const query = typeof body.query === 'string' ? body.query.trim() : '';
      const languageCode = typeof body.languageCode === 'string' ? body.languageCode.trim() : 'en';
      const isVoiceMode = Boolean(body.isVoiceMode);

      if (!query && !body.attachment) {
        res.status(400).json({
          code: 'BAD_REQUEST',
          message: 'Please provide a question or attach a document to analyze.',
          retryable: false,
        });
        return;
      }

      if (query.length > 4000) {
        res.status(400).json({
          code: 'BAD_REQUEST',
          message: 'Your message exceeds the 4,000-character limit. Please shorten it slightly.',
          retryable: false,
        });
        return;
      }

      let attachment: { mimeType: string; base64Data: string; fileName: string } | undefined;
      if (body.attachment && typeof body.attachment === 'object') {
        const att = body.attachment as Record<string, unknown>;
        const mimeType = typeof att.mimeType === 'string' ? att.mimeType.trim() : '';
        const base64Data = typeof att.base64Data === 'string' ? att.base64Data.trim() : '';
        const fileName = typeof att.fileName === 'string' ? att.fileName.trim().slice(0, 120) : 'document';

        if (!ALLOWED_ATTACHMENT_MIMES.has(mimeType)) {
          res.status(400).json({
            code: 'INVALID_FILE_TYPE',
            message: 'Supported attachments are JPEG, PNG, WebP images and PDF files.',
            retryable: false,
          });
          return;
        }
        // ~8 MB limit in base64 (~11M chars)
        if (!base64Data || base64Data.length > 11_000_000) {
          res.status(400).json({
            code: 'FILE_TOO_LARGE',
            message: 'Attachment must be smaller than 8 MB.',
            retryable: false,
          });
          return;
        }
        attachment = { mimeType, base64Data, fileName };
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const history = rawHistory
        .filter((h): h is { role: 'user' | 'assistant'; text: string } => {
          if (!h || typeof h !== 'object') return false;
          const rec = h as Record<string, unknown>;
          return (rec.role === 'user' || rec.role === 'assistant') && typeof rec.text === 'string';
        })
        .slice(-14)
        .map((h) => ({ role: h.role, text: h.text.slice(0, 2000) }));

      const result = await runCitizenOrchestrator({
        query: query || 'Please explain this uploaded document or notice clearly.',
        languageCode,
        history,
        attachment,
        isVoiceMode,
      });

      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json(formatted);
    }
  });

  app.post('/api/assistant/transcribe', aiLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
      const languageCode = typeof body.languageCode === 'string' ? body.languageCode.trim() : 'en';

      if (!audioBase64 || audioBase64.length > 12_000_000) {
        res.status(400).json({
          code: 'BAD_REQUEST',
          message: 'Audio clip is missing or exceeds maximum size.',
          retryable: false,
        });
        return;
      }

      if (!ALLOWED_AUDIO_MIMES.has(rawMime)) {
        res.status(400).json({
          code: 'BAD_REQUEST',
          message: `Unsupported audio format: ${rawMime}`,
          retryable: false,
        });
        return;
      }

      const ai = getGeminiClient();
      const lang = getLanguageByCode(languageCode);

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: rawMime,
                data: audioBase64,
              },
            },
            {
              text: `Transcribe the spoken citizen audio accurately in ${lang.englishName} (${lang.nativeName}). Return only the exact transcript text without extra commentary.`,
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      res.json({ transcript });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json(formatted);
    }
  });

  app.post('/api/assistant/tts', aiLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      const languageCode = typeof body.languageCode === 'string' ? body.languageCode.trim() : 'en';

      if (!text) {
        res.status(400).json({
          code: 'BAD_REQUEST',
          message: 'Text is required for speech synthesis.',
          retryable: false,
        });
        return;
      }

      const clippedText = text.slice(0, 1400);
      if (!isGeminiConfigured() || Date.now() < ttsCooldownUntil) {
        res.status(200).json({
          audioBase64: null,
          fallback: 'browser',
          reason: isGeminiConfigured() ? 'TTS_UNAVAILABLE' : 'MISSING_KEY',
        });
        return;
      }

      const ai = getGeminiClient();

      let response;
      try {
        // Note: send Modality.AUDIO without speechMetadata/speechConfig for broad endpoint compatibility
        response = await ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: clippedText,
          config: {
            responseModalities: [Modality.AUDIO],
          },
        });
      } catch (ttsErr) {
        const formatted = formatGeminiError(ttsErr, { silent: true });
        if (formatted.code === 'BAD_REQUEST' || formatted.code === 'MODEL_NOT_FOUND' || formatted.code === 'QUOTA_EXHAUSTED') {
          ttsCooldownUntil = Date.now() + 10 * 60_000;
        }
        res.status(200).json({
          audioBase64: null,
          fallback: 'browser',
          reason: formatted.code,
        });
        return;
      }

      const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        res.status(200).json({
          audioBase64: null,
          fallback: 'browser',
          reason: 'TTS_EMPTY',
        });
        return;
      }

      res.json({
        audioBase64,
        mimeType: 'audio/wav',
        model: 'gemini-3.8-flash-lite-tts',
      });
    } catch (err) {
      const formatted = formatGeminiError(err, { silent: true });
      res.status(200).json({
        audioBase64: null,
        fallback: 'browser',
        reason: formatted.code,
      });
    }
  });

  app.get('/api/hub/updates', async (req: Request, res: Response) => {
    const regionParam = typeof req.query.region === 'string' ? req.query.region : 'all';
    const langParam = typeof req.query.lang === 'string' ? req.query.lang : 'en';
    const forceRefresh = req.query.refresh === '1';
    const cacheKey = `${regionParam}:${langParam}`;
    const cached = hubCache.get(cacheKey);
    const now = Date.now();

    if (!forceRefresh && cached && cached.expiresAt > now) {
      res.json({
        configured: isGeminiConfigured(),
        retrievedAt: cached.retrievedAt,
        updates: cached.updates,
        portals: VERIFIED_PORTAL_DIRECTORY,
        apiSetu: getApiSetuCatalog(),
        ...(cached.notice ? { notice: cached.notice } : {}),
      });
      return;
    }

    if (!isGeminiConfigured()) {
      res.json({
        configured: false,
        retrievedAt: new Date().toISOString(),
        updates: [],
        portals: VERIFIED_PORTAL_DIRECTORY,
        apiSetu: getApiSetuCatalog(),
        notice: 'Live search updates require GEMINI_API_KEY in Settings > Secrets. Verified official portal links remain accessible below.',
      });
      return;
    }

    if (!forceRefresh && isSearchQuotaCooldownActive()) {
      res.json({
        configured: true,
        retrievedAt: new Date().toISOString(),
        updates: [],
        portals: VERIFIED_PORTAL_DIRECTORY,
        apiSetu: getApiSetuCatalog(),
        notice: 'Live web search quota is temporarily limited; showing the verified official India and Tamil Nadu portal directory below.',
      });
      return;
    }

    try {
      const ai = getGeminiClient();
      const lang = getLanguageByCode(langParam);
      const regionPrompt =
        regionParam === 'tn'
          ? 'Tamil Nadu government schemes, TNeGA e-Sevai, Tamil Nadu scholarships, and state public service notices'
          : regionParam === 'india'
            ? 'India central government schemes, National Scholarship Portal (NSP), DigiLocker, and CPGRAMS citizen service updates'
            : 'India central government and Tamil Nadu official public service updates, scholarships, education announcements, and citizen portals';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Search for real, verified official information on ${regionPrompt}. Summarize up to 6 genuinely verified items in ${lang.englishName}. Return ONLY a JSON array of objects with fields: "title", "description", "date", "organisation", "region" ("India" or "Tamil Nadu"), "category", "url" (must be an official .gov.in or .nic.in URL from search results, never fabricated).`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const retrievedAt = new Date().toISOString();
      const rawItems = extractJsonArray(response.text ?? '');
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const groundedUrls = new Map<string, string>();
      for (const ch of groundingChunks) {
        if (ch.web?.uri && isSafeHttpUrl(ch.web.uri)) {
          groundedUrls.set(ch.web.uri.toLowerCase(), ch.web.title ?? extractDomain(ch.web.uri));
        }
      }

      const verifiedUpdates: HubUpdateItem[] = [];
      for (const item of rawItems) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const url = typeof rec.url === 'string' ? rec.url.trim() : '';
        if (!url || !isSafeHttpUrl(url)) continue;

        const domainStatus = classifyOfficialDomain(url);
        const isGrounded = groundedUrls.has(url.toLowerCase());
        if (!isGrounded && domainStatus === 'Grounded Web Source') continue;

        verifiedUpdates.push({
          title: typeof rec.title === 'string' ? rec.title.trim() : extractDomain(url),
          description: typeof rec.description === 'string' ? rec.description.trim() : '',
          date: typeof rec.date === 'string' && rec.date.trim() ? rec.date.trim() : retrievedAt.slice(0, 10),
          organisation: typeof rec.organisation === 'string' ? rec.organisation.trim() : 'Official Portal',
          region: rec.region === 'Tamil Nadu' ? 'Tamil Nadu' : 'India',
          category: typeof rec.category === 'string' ? rec.category.trim() : 'Public Service',
          url,
          domain: extractDomain(url),
        });
      }

      // If JSON parsing yielded few items, convert grounded .gov.in/.nic.in search chunks directly
      if (verifiedUpdates.length === 0) {
        for (const ch of groundingChunks) {
          const uri = ch.web?.uri;
          if (!uri || !isSafeHttpUrl(uri)) continue;
          if (classifyOfficialDomain(uri) !== 'Official Government Domain') continue;
          verifiedUpdates.push({
            title: ch.web?.title?.trim() || extractDomain(uri),
            description: 'Verified official portal surfaced via live search grounding.',
            date: retrievedAt.slice(0, 10),
            organisation: extractDomain(uri),
            region: extractDomain(uri).includes('tn.') || extractDomain(uri).includes('tnega') ? 'Tamil Nadu' : 'India',
            category: 'Official Portal',
            url: uri,
            domain: extractDomain(uri),
          });
        }
      }

      const finalUpdates = verifiedUpdates.slice(0, 6);
      hubCache.set(cacheKey, {
        expiresAt: now + 15 * 60_000,
        retrievedAt,
        updates: finalUpdates,
      });

      res.json({
        configured: true,
        retrievedAt,
        updates: finalUpdates,
        portals: VERIFIED_PORTAL_DIRECTORY,
        apiSetu: getApiSetuCatalog(),
      });
    } catch (err) {
      const formatted = formatGeminiError(err, { silent: true });
      const retrievedAt = new Date().toISOString();
      if (formatted.code === 'QUOTA_EXHAUSTED') {
        markSearchQuotaCooldown();
      }
      const notice =
        formatted.code === 'QUOTA_EXHAUSTED'
          ? 'Live web search quota is temporarily limited; showing the verified official India and Tamil Nadu portal directory below.'
          : formatted.message;
      hubCache.set(cacheKey, {
        expiresAt: Date.now() + 3 * 60_000,
        retrievedAt,
        updates: [],
        notice,
      });
      res.status(200).json({
        configured: true,
        retrievedAt,
        updates: [],
        portals: VERIFIED_PORTAL_DIRECTORY,
        apiSetu: getApiSetuCatalog(),
        notice,
      });
    }
  });
}
