import {
  getGeminiClient,
  isSearchQuotaCooldownActive,
  markSearchQuotaCooldown,
} from './geminiClient.ts';
import { selectRelevantAgents } from '../src/core/agentRegistry.ts';
import { getLanguageByCode } from '../src/core/languages.ts';
import {
  classifyOfficialDomain,
  detectMissingDetailsForQuery,
  extractDomain,
  isSafeHttpUrl,
  prioritizeOfficialWebsiteCards,
  type AssistantTurnResponse,
  type OfficialWebsiteCard,
} from '../src/core/problemAnalyzer.ts';

export interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AttachmentInput {
  mimeType: string;
  base64Data: string;
  fileName: string;
}

export interface OrchestrateInput {
  query: string;
  languageCode: string;
  history?: HistoryTurn[];
  attachment?: AttachmentInput;
  isVoiceMode?: boolean;
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function toStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 8);
}

export async function runCitizenOrchestrator(input: OrchestrateInput): Promise<AssistantTurnResponse> {
  const ai = getGeminiClient();
  const language = getLanguageByCode(input.languageCode);
  const selection = selectRelevantAgents({
    query: input.query,
    languageCode: input.languageCode,
    hasAttachment: Boolean(input.attachment),
    isVoiceMode: input.isVoiceMode,
  });

  const missingHints = detectMissingDetailsForQuery(input.query);
  const activeAgentNames = selection.agents.map((a) => `${a.name} (${a.focus})`).join('; ');
  const retrievedAt = new Date().toISOString();

  const historyContext = (input.history ?? [])
    .slice(-14)
    .map((turn) => `${turn.role === 'user' ? 'Citizen' : 'KALAM AI'}: ${turn.text}`)
    .join('\n');

  const systemInstruction = `You are KALAM AI, an independent, multilingual, voice-first Indian citizen-assistance intelligence platform.
CRITICAL RULES:
1. Never claim to be an official government application or affiliated with the Government of India or any state government.
2. Respond in ${language.englishName} (${language.nativeName}) for all citizen-facing text fields.
3. Active specialized roles for this turn: ${activeAgentNames}.
4. NATURAL CONVERSATION FIRST:
   - Read the Recent Conversation carefully and REMEMBER every detail the citizen already told you (location, dates, scheme, who they contacted, desired outcome). NEVER repeat a question the citizen already answered.
   - Do NOT generate forms, tables, or lengthy structured reports on every turn.
   - When helping with a public-service problem or delayed service, gradually understand: (a) what happened, (b) where it happened, (c) when it started/happened, (d) which department or authority may be involved, (e) whether they already contacted anyone, and (f) what outcome they want.
   - If important details are still needed to give accurate, grounded guidance, set "responseStage": "clarifying", write a warm 1-2 sentence conversational "replyText" acknowledging their message, and ask ONLY ONE clear, natural follow-up question in "followUpQuestion" (and include it naturally in "replyText" or right after it). During "clarifying" turns, keep "relevantInformation": [], "whatYouCanDo": [], "requiredDocuments": [], "verifiedContacts": [], "additionalDetails": [], "suggestedUrls": [], "problemCard": null, and "complaintCard": null.
   - Do NOT force unnecessary questions. If the citizen already gave enough context—OR asked a direct informational question (such as finding an official website/portal, or explaining an uploaded notice/document)—set "responseStage": "final_guidance" and deliver a concise, helpful response inside the chat.
5. FINAL GUIDANCE ("responseStage": "final_guidance"):
   - Write a clear, concise conversational overview in "replyText".
   - Include ONLY relevant items in "understandingYourProblem", "whatYouCanDo" (clear next steps), "requiredDocuments" (documents/evidence if relevant), "verifiedContacts" (ONLY verified helplines/offices from grounding, or [] if unverified), and "suggestedUrls" (official .gov.in / .nic.in portals).
   - Include "complaintCard" ONLY if the user needs a written grievance/complaint draft AND sufficient details (issue + location/authority) are available; otherwise set "complaintCard": null. Set "problemCard": null unless explicitly summarizing a multi-turn case.
6. STRICT GROUNDING & PRIVACY:
   - Never invent URLs, office addresses, phone numbers, officials, deadlines, procedures, or complaint reference numbers. If unverified, say so honestly in "importantNote".
   - Prioritize official Indian government domains (.gov.in, .nic.in, tn.gov.in).
   - Never ask for passwords, OTPs, PINs, or full Aadhaar/bank numbers.
7. Output ONLY valid JSON (no prose outside JSON) matching this exact schema:
{
  "responseStage": "clarifying" | "final_guidance",
  "replyText": "Natural conversational response in ${language.englishName} suitable to show directly in a chat bubble.",
  "understandingYourProblem": "1 concise sentence summarizing what is understood so far.",
  "followUpQuestion": "Single natural follow-up question if responseStage is clarifying, else empty string.",
  "whatYouCanDo": ["concise step 1", "concise step 2"],
  "relevantInformation": ["relevant fact or department guidance"],
  "requiredDocuments": ["document or evidence needed, if relevant"],
  "verifiedContacts": ["ONLY verified contact/address if grounded, else empty array"],
  "officialWebsiteSummary": "Short note naming official portal(s) if responseStage is final_guidance, else empty string.",
  "additionalDetails": ["other verified details if relevant"],
  "importantNote": "Independent-platform notice or honest note on unverified details.",
  "spokenSummary": "Natural 1-3 sentence spoken version in ${language.englishName} for voice playback.",
  "problemCard": null,
  "complaintCard": null or {
    "title": "Factual complaint title",
    "description": "Professionally written draft complaint based strictly on facts the citizen shared",
    "location": "Exact location provided by citizen",
    "datePeriod": "Timeframe provided by citizen",
    "responsibleAuthority": "Likely responsible department/authority",
    "suggestedAction": "What to do after reviewing",
    "officialWebsite": "Verified official .gov.in/.nic.in URL",
    "requiresUserConfirmation": true
  },
  "suggestedUrls": [
    {
      "title": "Official Portal Name",
      "department": "Department or Ministry",
      "description": "Short 1-line description",
      "url": "https://..."
    }
  ]
}`;

  const promptText = [
    historyContext ? `Recent Conversation (remember everything already answered):\n${historyContext}` : '',
    `Latest Citizen Message: ${input.query}`,
    historyContext.length === 0 && missingHints.length > 0
      ? `Details not yet provided: ${missingHints.join('; ')}. Ask at most ONE natural question if needed.`
      : '',
    input.attachment ? `Uploaded attachment: ${input.attachment.fileName} (${input.attachment.mimeType})` : '',
    `Domain focus: ${selection.detectedDomain}. Keep the reply natural and conversational.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const contents = input.attachment
    ? {
        parts: [
          {
            inlineData: {
              mimeType: input.attachment.mimeType,
              data: input.attachment.base64Data,
            },
          },
          { text: promptText },
        ],
      }
    : promptText;

  const useSearchTool = selection.needsWebResearch && !isSearchQuotaCooldownActive();
  let response;
  let actualResearchPerformed = useSearchTool;
  let searchQuotaLimited = selection.needsWebResearch && isSearchQuotaCooldownActive();

  const isRetryableUpstreamError = (err: unknown): boolean => {
    const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
    const isAuthOrClient =
      msg.includes('api_key_invalid') ||
      msg.includes('permission_denied') ||
      msg.includes('401') ||
      msg.includes('403') ||
      msg.includes('invalid argument');
    return !isAuthOrClient;
  };

  try {
    response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        ...(useSearchTool ? { tools: [{ googleSearch: {} }] } : {}),
      },
    });
  } catch (primaryErr) {
    if (!isRetryableUpstreamError(primaryErr)) {
      throw primaryErr;
    }

    const msg = (primaryErr instanceof Error ? primaryErr.message : String(primaryErr)).toLowerCase();
    const isQuota = msg.includes('429') || msg.includes('resource_exhausted') || msg.includes('quota');

    if (useSearchTool && isQuota) {
      markSearchQuotaCooldown();
      searchQuotaLimited = true;
    }
    actualResearchPerformed = false;

    try {
      if (useSearchTool) {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: { systemInstruction },
        });
      } else {
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents,
          config: { systemInstruction },
        });
      }
    } catch (secondaryErr) {
      if (!isRetryableUpstreamError(secondaryErr)) {
        throw secondaryErr;
      }
      response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents,
        config: { systemInstruction },
      });
    }
  }

  const rawText = (response.text ?? '').trim();
  const parsed = extractJsonObject(rawText);

  const responseStage: 'clarifying' | 'final_guidance' =
    parsed?.responseStage === 'clarifying' ? 'clarifying' : 'final_guidance';

  // Extract verified grounding chunks from Google Search
  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const groundedCards: OfficialWebsiteCard[] = [];

  if (responseStage === 'final_guidance') {
    for (const chunk of groundingChunks) {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title;
      if (uri && isSafeHttpUrl(uri)) {
        const domain = extractDomain(uri);
        groundedCards.push({
          title: title?.trim() || domain,
          department: domain.endsWith('.gov.in') || domain.endsWith('.nic.in') ? 'Government Portal' : 'Web Reference',
          description: `Verified search result retrieved for your request.`,
          domain,
          url: uri,
          sourceDate: retrievedAt.slice(0, 10),
          verificationStatus: classifyOfficialDomain(uri),
        });
      }
    }

    const suggestedRaw = Array.isArray(parsed?.suggestedUrls) ? parsed.suggestedUrls : [];
    for (const item of suggestedRaw) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const url = typeof rec.url === 'string' ? rec.url.trim() : '';
        if (url && isSafeHttpUrl(url)) {
          const status = classifyOfficialDomain(url);
          const alreadyGrounded = groundedCards.some((g) => g.url.toLowerCase() === url.toLowerCase());
          if (alreadyGrounded || status === 'Official Government Domain' || status === 'Authoritative Public Portal') {
            groundedCards.push({
              title: typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim() : extractDomain(url),
              department: typeof rec.department === 'string' && rec.department.trim() ? rec.department.trim() : 'Public Authority',
              description: typeof rec.description === 'string' && rec.description.trim() ? rec.description.trim() : 'Official public service portal.',
              domain: extractDomain(url),
              url,
              sourceDate: retrievedAt.slice(0, 10),
              verificationStatus: status,
            });
          }
        }
      }
    }
  }

  const websiteCards = prioritizeOfficialWebsiteCards(groundedCards).slice(0, 5);

  const limitationSuffix =
    responseStage === 'final_guidance' && searchQuotaLimited
      ? ' Note: Live web search quota is temporarily limited, so real-time search links were not retrieved for this turn.'
      : '';

  if (!parsed) {
    return {
      responseStage: 'final_guidance',
      replyText: rawText || 'I have reviewed your message. Could you share a bit more detail so I can guide you accurately?',
      understandingYourProblem: rawText || 'I have reviewed your request.',
      relevantInformation: [],
      whatYouCanDo: [],
      officialWebsiteSummary: websiteCards.length > 0 ? `Refer to ${websiteCards[0].domain}` : '',
      additionalDetails: [],
      requiredDocuments: [],
      verifiedContacts: [],
      importantNote:
        'KALAM AI is an independent citizen-assistance platform and is not an official government application.' +
        limitationSuffix,
      spokenSummary: rawText.slice(0, 320) || 'I have reviewed your request.',
      websiteCards,
      agentsUsed: selection.agents.map((a) => ({ id: a.id, name: a.name, categoryLabel: a.categoryLabel })),
      researchPerformed: actualResearchPerformed,
      retrievedAt,
    };
  }

  const pCard =
    responseStage === 'final_guidance' && parsed.problemCard && typeof parsed.problemCard === 'object'
      ? (parsed.problemCard as Record<string, unknown>)
      : null;
  const cCard =
    responseStage === 'final_guidance' && parsed.complaintCard && typeof parsed.complaintCard === 'object'
      ? (parsed.complaintCard as Record<string, unknown>)
      : null;

  const complaintUrlRaw = typeof cCard?.officialWebsite === 'string' ? cCard.officialWebsite.trim() : '';
  const safeComplaintUrl = isSafeHttpUrl(complaintUrlRaw)
    ? complaintUrlRaw
    : websiteCards[0]?.url ?? 'https://pgportal.gov.in/';

  const followUp =
    typeof parsed.followUpQuestion === 'string' && parsed.followUpQuestion.trim()
      ? parsed.followUpQuestion.trim()
      : undefined;
  const understanding =
    typeof parsed.understandingYourProblem === 'string' && parsed.understandingYourProblem.trim()
      ? parsed.understandingYourProblem.trim()
      : 'I understand what you shared.';
  const replyText =
    typeof parsed.replyText === 'string' && parsed.replyText.trim()
      ? parsed.replyText.trim()
      : [understanding, followUp].filter(Boolean).join(' ');

  return {
    responseStage,
    replyText,
    understandingYourProblem: understanding,
    relevantInformation: responseStage === 'final_guidance' ? toStringArray(parsed.relevantInformation) : [],
    whatYouCanDo: responseStage === 'final_guidance' ? toStringArray(parsed.whatYouCanDo) : [],
    officialWebsiteSummary:
      responseStage === 'final_guidance' &&
      typeof parsed.officialWebsiteSummary === 'string' &&
      parsed.officialWebsiteSummary.trim()
        ? parsed.officialWebsiteSummary.trim()
        : websiteCards.length > 0
          ? `Official portal: ${websiteCards[0].domain}`
          : '',
    additionalDetails: responseStage === 'final_guidance' ? toStringArray(parsed.additionalDetails) : [],
    requiredDocuments: responseStage === 'final_guidance' ? toStringArray(parsed.requiredDocuments) : [],
    verifiedContacts:
      responseStage === 'final_guidance' && actualResearchPerformed && groundingChunks.length > 0
        ? toStringArray(parsed.verifiedContacts)
        : [],
    importantNote:
      (typeof parsed.importantNote === 'string' && parsed.importantNote.trim()
        ? parsed.importantNote.trim()
        : 'KALAM AI is an independent citizen-assistance platform and is not affiliated with any government body.') +
      limitationSuffix,
    followUpQuestion: followUp,
    spokenSummary:
      typeof parsed.spokenSummary === 'string' && parsed.spokenSummary.trim()
        ? parsed.spokenSummary.trim()
        : replyText.slice(0, 360),
    problemCard: pCard
      ? {
          problem: String(pCard.problem ?? 'Citizen Inquiry'),
          what: String(pCard.what ?? input.query),
          where: String(pCard.where ?? 'Not specified yet'),
          when: String(pCard.when ?? 'Not specified yet'),
          department: String(pCard.department ?? 'To be determined'),
          currentStatus: String(pCard.currentStatus ?? 'Reported by citizen'),
          missingInformation: String(pCard.missingInformation ?? 'None'),
          nextStep: String(pCard.nextStep ?? 'Review official portal guidance'),
        }
      : undefined,
    complaintCard: cCard
      ? {
          title: String(cCard.title ?? 'Citizen Grievance Draft'),
          description: String(cCard.description ?? input.query),
          location: String(cCard.location ?? 'Location details needed'),
          datePeriod: String(cCard.datePeriod ?? 'Not specified'),
          responsibleAuthority: String(cCard.responsibleAuthority ?? 'Local Municipal / State Authority'),
          suggestedAction: String(cCard.suggestedAction ?? 'Review and submit via the official portal'),
          officialWebsite: safeComplaintUrl,
          requiresUserConfirmation: true,
        }
      : undefined,
    websiteCards,
    agentsUsed: selection.agents.map((a) => ({ id: a.id, name: a.name, categoryLabel: a.categoryLabel })),
    researchPerformed: actualResearchPerformed,
    retrievedAt,
  };
}
