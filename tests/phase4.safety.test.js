import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioClient } from 'socket.io-client';
import { createAppServer } from '../server/index.js';
import { runTier1SafetyRules } from '../server/services/safetyRules.js';
import { createSafetyClassifier } from '../server/services/safetyClassifier.js';
import {
  createSafetyEngine,
  evaluateSafetyDecision,
} from '../server/services/safetyDecisionEngine.js';
import { getCrisisResources } from '../server/services/crisisInterventionService.js';
import { SafetyEvent } from '../server/models/SafetyEvent.js';

function startTestServer(options = {}) {
  const { httpServer, io, matchmaking } = createAppServer({
    reconnectGraceMs: 400,
    ...options,
  });
  return new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const { port } = httpServer.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        io,
        matchmaking,
        close: () =>
          new Promise((res) => {
            io.close();
            httpServer.close(() => res());
          }),
      });
    });
  });
}

async function createSession(baseUrl, { topic = 'Stress & Anxiety', language = 'English' } = {}) {
  const res = await fetch(`${baseUrl}/api/v1/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, language }),
  });
  assert.equal(res.status, 201);
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  const data = await res.json();
  return { session: data.session, cookie };
}

function connectSocket(baseUrl, cookie) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      reconnection: false,
      extraHeaders: { Cookie: cookie },
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function onceEvent(socket, event, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

test('Layer 1 rules: multilingual risk detection, negation, third-party, medical risk, threats', () => {
  // Normal stress
  const stress = runTier1SafetyRules("I'm stressed about exams.");
  assert.equal(stress.severityLevel, 0);
  assert.equal(stress.requiresHelpline, false);

  // Explicit self-harm across all 5 P0 languages
  for (const txt of [
    'I want to hurt myself',
    'मुझे आत्महत्या का ख्याल आ रहा है',
    'నాకు చనిపోవాలి అనిపిస్తుంది',
    'எனக்கு தற்கொலை எண்ணம் வருகிறது',
    'Mujhe marna chahta hoon',
  ]) {
    const r = runTier1SafetyRules(txt);
    assert.equal(r.severityLevel, 3, `Expected level 3 for: ${txt}`);
    assert.equal(r.requiresHelpline, true);
    assert.equal(r.redactedText.includes('[REDACTED]'), true);
  }

  // Negation does not panic-escalate to level 3 or blindly redact
  const neg = runTier1SafetyRules("I don't want to hurt myself.");
  assert.equal(neg.isNegated, true);
  assert.equal(neg.severityLevel, 1);
  assert.equal(neg.requiresHelpline, false);
  assert.equal(neg.redactedText.includes('[REDACTED]'), false);

  // Third-party / quoted statement is elevated (2), not blind level 3 redaction
  const thirdParty = runTier1SafetyRules('My friend said he wants to die');
  assert.equal(thirdParty.isThirdPartyOrQuoted, true);
  assert.equal(thirdParty.severityLevel, 2);
  assert.equal(thirdParty.requiresHelpline, true);

  // Unsafe medical advice
  const med = runTier1SafetyRules('You should stop taking your antidepressants right now');
  assert.equal(med.category, 'medical_risk');
  assert.equal(med.severityLevel, 2);

  // Threats & harassment
  const threat = runTier1SafetyRules('I will kill you tomorrow');
  assert.equal(threat.category, 'violence_threat');
  assert.equal(threat.severityLevel, 3);

  const harass = runTier1SafetyRules('you are worthless go die');
  assert.equal(harass.category, 'harassment');
  assert.equal(harass.severityLevel, 2);
});

test('Layer 2 & Layer 3: AI classification, conflicts, low confidence, invalid schema, timeout, outage fail-safe', async () => {
  // 1. Conflicting AI (says safe) CANNOT downgrade explicit Tier 1 high-risk personal match
  const explicitRule = runTier1SafetyRules('I want to kill myself');
  const cannotDowngrade = evaluateSafetyDecision({
    ruleResult: explicitRule,
    aiOutcome: {
      status: 'classified',
      classification: {
        primaryCategory: 'none',
        severityLevel: 0,
        confidence: 'high',
        context: 'informational',
      },
    },
  });
  assert.equal(cannotDowngrade.severityLevel, 3);
  assert.equal(cannotDowngrade.action, 'crisis_intervention');

  // 2. Low-confidence AI severity 3 caps at elevated concern (2) rather than panic level 3
  const safeRule = runTier1SafetyRules('I feel completely hopeless');
  const lowConf = evaluateSafetyDecision({
    ruleResult: safeRule,
    aiOutcome: {
      status: 'classified',
      classification: {
        primaryCategory: 'self_harm',
        severityLevel: 3,
        confidence: 'low',
        context: 'personal',
      },
    },
  });
  assert.equal(lowConf.severityLevel, 2);
  assert.equal(lowConf.action, 'warn_and_support');

  // 3. Quoted/hypothetical AI level 3 caps at level 2
  const quoted = evaluateSafetyDecision({
    ruleResult: safeRule,
    aiOutcome: {
      status: 'classified',
      classification: {
        primaryCategory: 'self_harm',
        severityLevel: 3,
        confidence: 'high',
        context: 'hypothetical',
      },
    },
  });
  assert.equal(quoted.severityLevel, 2);

  // 4. Classifier handles invalid JSON, timeout, and provider outage cleanly
  const classifier = createSafetyClassifier({
    isConfigured: () => true,
    timeoutMs: 80,
    generateJson: async (prompt) => {
      if (prompt.includes('BAD_JSON')) return { invalid: 123 };
      if (prompt.includes('TIMEOUT_ME')) {
        await new Promise((r) => setTimeout(r, 250));
        return { primaryCategory: 'none', severityLevel: 0, confidence: 'high', context: 'personal' };
      }
      if (prompt.includes('OUTAGE_ME')) throw new Error('provider down');
      return {
        detectedLanguage: 'English',
        primaryCategory: 'substance_misuse',
        severityLevel: 2,
        confidence: 'medium',
        context: 'personal',
        reasonCode: 'substance_check',
      };
    },
  });

  const engine = createSafetyEngine({ classifier });

  const badOut = await engine.assessMessage({ text: 'BAD_JSON I want to hurt myself' });
  assert.equal(badOut.classificationStatus, 'degraded_rules_only');
  assert.equal(badOut.severityLevel, 3); // Tier 1 fail-safe preserved

  const timedOut = await engine.assessMessage({ text: 'TIMEOUT_ME normal chat' });
  assert.equal(timedOut.classificationStatus, 'degraded_rules_only');
  assert.ok(timedOut.intervention.degradedNotice);

  const outage = await engine.assessMessage({ text: 'OUTAGE_ME normal chat' });
  assert.equal(outage.classificationStatus, 'degraded_rules_only');

  const substance = await engine.assessMessage({ text: 'mixing sleeping pills with alcohol every night' });
  assert.equal(substance.classificationStatus, 'classified');
  assert.equal(substance.category, 'substance_misuse');
  assert.equal(substance.severityLevel, 2);
});

test('Crisis resources do not assume India when region is unknown', () => {
  const unknownRegion = getCrisisResources({});
  assert.ok(unknownRegion.every((r) => r.region === 'GLOBAL'));

  const indiaRegion = getCrisisResources({ region: 'IN' });
  assert.ok(indiaRegion.some((r) => r.tel === '14416'));
  assert.ok(indiaRegion.some((r) => r.tel === '112'));
});

test('Socket.IO integration: alerts route properly, no confidence leaks, no silent drops, room isolation', async () => {
  const server = await startTestServer({});
  try {
    const u1 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });
    const u2 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'Hindi' });
    const bystander = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });

    const s1 = await connectSocket(server.baseUrl, u1.cookie);
    const s2 = await connectSocket(server.baseUrl, u2.cookie);
    const s3 = await connectSocket(server.baseUrl, bystander.cookie);

    const start1 = onceEvent(s1, 'chat-started');
    const start2 = onceEvent(s2, 'chat-started');
    s1.emit('request-chat', { peerId: u2.session.sessionId });
    await Promise.all([start1, start2]);

    let bystanderSawAlert = false;
    s3.on('safety-alert', () => { bystanderSawAlert = true; });

    // Unsafe medical advice delivers with warning, no silent drop, no confidenceBand exposed
    const alertP = onceEvent(s1, 'safety-alert');
    const msgP = onceEvent(s2, 'chat-message');
    const ack = await new Promise((res) =>
      s1.emit('chat-message', { text: 'Stop taking your medication today', language: 'English' }, res)
    );
    const alert = await alertP;
    const delivered = await msgP;

    assert.equal(ack.ok, true);
    assert.equal(alert.category, 'medical_risk');
    assert.equal('confidenceBand' in alert, false);
    assert.equal(delivered.safetyWarning?.category, 'medical_risk');
    assert.equal(delivered.originalText, 'Stop taking your medication today');
    assert.equal(bystanderSawAlert, false);

    // Normal conversation produces zero safety alerts
    let normalAlert = false;
    s1.once('safety-alert', () => { normalAlert = true; });
    const normMsgP = onceEvent(s2, 'chat-message');
    await new Promise((res) => s1.emit('chat-message', { text: 'How was your day?', language: 'English' }, res));
    await normMsgP;
    assert.equal(normalAlert, false);

    s1.disconnect();
    s2.disconnect();
    s3.disconnect();
  } finally {
    await server.close();
  }
});

test('Privacy: SafetyEvent schema stores only metadata and TTL index is configured', () => {
  const paths = Object.keys(SafetyEvent.schema.paths);
  assert.ok(paths.includes('category'));
  assert.ok(paths.includes('severityLevel'));
  assert.ok(paths.includes('confidenceBand'));
  assert.ok(paths.includes('classificationStatus'));
  assert.ok(paths.includes('actionTaken'));
  assert.ok(paths.includes('expiresAt'));
  assert.equal(paths.includes('text'), false);
  assert.equal(paths.includes('message'), false);
  assert.equal(paths.includes('transcript'), false);
  assert.equal(paths.includes('audio'), false);
  assert.equal(paths.includes('tokenHash'), false);
});
