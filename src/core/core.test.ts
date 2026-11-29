import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_REGISTRY, selectRelevantAgents } from './agentRegistry';
import { SUPPORTED_LANGUAGES, getLanguageByCode } from './languages';
import {
  classifyOfficialDomain,
  detectMissingDetailsForQuery,
  isSafeHttpUrl,
  prioritizeOfficialWebsiteCards,
  validateComplaintDraft,
} from './problemAnalyzer';
import {
  DEFAULT_SILENCE_TIMEOUT_SEC,
  clampSilenceTimeoutSec,
  hasSilenceTimedOut,
  mergeTranscriptSegment,
  shouldAutoResumeListening,
} from './voiceSession';

test('agent registry contains at least 125 specialized agent roles', () => {
  assert.ok(AGENT_REGISTRY.length >= 125, `Expected >= 125 agents, got ${AGENT_REGISTRY.length}`);
  const uniqueIds = new Set(AGENT_REGISTRY.map((a) => a.id));
  assert.equal(uniqueIds.size, AGENT_REGISTRY.length);
});

test('dynamic orchestrator selects targeted subset (never all 125) for scholarship delay', () => {
  const result = selectRelevantAgents({
    query: 'My scholarship has been pending for two months.',
    languageCode: 'en',
    isVoiceMode: true,
  });
  assert.equal(result.detectedDomain, 'scholarship');
  assert.equal(result.needsWebResearch, true);
  assert.ok(result.agents.length >= 4 && result.agents.length <= 12);
  assert.ok(result.agents.some((a) => a.name === 'Scholarship Discovery Agent'));
  assert.ok(result.agents.some((a) => a.name === 'Application Tracking Guidance Agent'));
});

test('dynamic orchestrator selects civic complaint and Tamil language agents appropriately', () => {
  const result = selectRelevantAgents({
    query: 'There is garbage accumulating near my street in Chennai.',
    languageCode: 'ta',
  });
  assert.equal(result.detectedDomain, 'civic_complaint');
  assert.ok(result.agents.some((a) => a.name === 'Garbage Complaint Agent'));
  assert.ok(result.agents.some((a) => a.name === 'Complaint Drafting Agent'));
  assert.ok(result.agents.some((a) => a.name === 'Tamil Language Agent'));
});

test('supported languages include 15 Indian and 10 International languages', () => {
  const indian = SUPPORTED_LANGUAGES.filter((l) => l.category === 'indian');
  const intl = SUPPORTED_LANGUAGES.filter((l) => l.category === 'international');
  assert.equal(indian.length, 15);
  assert.equal(intl.length, 10);
  assert.equal(getLanguageByCode('ta').nativeName, 'தமிழ்');
  assert.equal(getLanguageByCode('ja').nativeName, '日本語');
});

test('URL validator blocks XSS schemes and prioritizes .gov.in / .nic.in domains', () => {
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,hello'), false);
  assert.equal(isSafeHttpUrl('https://scholarships.gov.in/'), true);

  assert.equal(classifyOfficialDomain('https://scholarships.gov.in/'), 'Official Government Domain');
  assert.equal(classifyOfficialDomain('https://tnedistrict.tn.gov.in/'), 'Official Government Domain');
  assert.equal(classifyOfficialDomain('https://example.com/blog'), 'Grounded Web Source');

  const sorted = prioritizeOfficialWebsiteCards([
    {
      title: 'Blog',
      department: 'Third Party',
      description: 'Guide',
      domain: 'example.com',
      url: 'https://example.com/guide',
      sourceDate: '2026',
      verificationStatus: 'Grounded Web Source',
    },
    {
      title: 'NSP',
      department: 'Ministry of Electronics & IT',
      description: 'Official Portal',
      domain: 'scholarships.gov.in',
      url: 'https://scholarships.gov.in/',
      sourceDate: '2026',
      verificationStatus: 'Official Government Domain',
    },
    {
      title: 'Malicious',
      department: 'Bad',
      description: 'XSS',
      domain: 'bad',
      url: 'javascript:alert(1)',
      sourceDate: '2026',
      verificationStatus: 'Grounded Web Source',
    },
  ]);

  assert.equal(sorted.length, 2);
  assert.equal(sorted[0].domain, 'scholarships.gov.in');
});

test('missing information detector identifies clarifying gaps and validates complaint drafts', () => {
  const gaps = detectMissingDetailsForQuery('My scholarship has been pending for two months.');
  assert.ok(gaps.length >= 2);

  const errors = validateComplaintDraft({ title: 'Hi', description: 'Short', location: '' });
  assert.equal(errors.length, 3);

  const valid = validateComplaintDraft({
    title: 'Uncollected Garbage on Anna Salai',
    description: 'Waste bins have overflowed for four consecutive days near Ward 112.',
    location: 'Anna Salai, Ward 112, Chennai, Tamil Nadu',
    officialWebsite: 'https://erp.chennaicorporation.gov.in/',
  });
  assert.equal(valid.length, 0);
});

test('voice session silence timeout defaults to 20s, clamps 10-30s, and ignores non-listening states', () => {
  assert.equal(DEFAULT_SILENCE_TIMEOUT_SEC, 20);
  assert.equal(clampSilenceTimeoutSec(5), 10);
  assert.equal(clampSilenceTimeoutSec(45), 30);
  assert.equal(clampSilenceTimeoutSec(25), 25);
  assert.equal(clampSilenceTimeoutSec(Number.NaN), 20);

  assert.equal(hasSilenceTimedOut(1000, 19_000, 20, 'listening'), false);
  assert.equal(hasSilenceTimedOut(1000, 21_000, 20, 'listening'), true);
  assert.equal(hasSilenceTimedOut(1000, 50_000, 20, 'speaking'), false);
  assert.equal(hasSilenceTimedOut(1000, 50_000, 20, 'processing'), false);
  assert.equal(hasSilenceTimedOut(1000, 50_000, 20, 'paused'), false);
});

test('voice session auto-resumes listening after response and merges continuous transcript segments', () => {
  assert.equal(
    shouldAutoResumeListening({
      sessionActive: true,
      status: 'speaking',
      isPausedByUser: false,
      hasFatalError: false,
    }),
    true
  );
  assert.equal(
    shouldAutoResumeListening({
      sessionActive: true,
      status: 'paused',
      isPausedByUser: true,
      hasFatalError: false,
    }),
    false
  );
  assert.equal(
    shouldAutoResumeListening({
      sessionActive: false,
      status: 'disconnected',
      isPausedByUser: false,
      hasFatalError: false,
    }),
    false
  );

  const combined = mergeTranscriptSegment('My scholarship has been pending', 'in Tamil Nadu since August.');
  assert.equal(combined, 'My scholarship has been pending in Tamil Nadu since August.');
  assert.equal(mergeTranscriptSegment('Hello world', 'hello world'), 'Hello world');
});
