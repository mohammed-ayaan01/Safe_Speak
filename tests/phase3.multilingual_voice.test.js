import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioClient } from 'socket.io-client';
import { createAppServer } from '../server/index.js';
import {
  createTranslationService,
  detectLanguageHeuristic,
} from '../server/services/translationService.js';
import { createSttService } from '../server/services/sttService.js';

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

test('Heuristic detection identifies all 5 P0 languages and mixed Hinglish', () => {
  assert.equal(detectLanguageHeuristic('I feel anxious about my exam tomorrow'), 'English');
  assert.equal(detectLanguageHeuristic('मुझे परीक्षा की चिंता हो रही है'), 'Hindi');
  assert.equal(detectLanguageHeuristic('నాకు పరీక్షల గురించి ఆందోళనగా ఉంది'), 'Telugu');
  assert.equal(detectLanguageHeuristic('எனக்கு தேர்வுகள் குறித்து மன அழுத்தம் உள்ளது'), 'Tamil');
  assert.equal(detectLanguageHeuristic('Mujhe exam ko lekar bohot tension ho rahi hai yaar'), 'Hinglish');
});

test('Translation service handles all P0 pairs, Hinglish, skipping, retries, timeout, and invalid JSON', async () => {
  let calls = 0;
  const mockSvc = createTranslationService({
    isConfigured: () => true,
    timeoutMs: 120,
    generateJson: async (prompt) => {
      calls += 1;
      if (prompt.includes('TRANSIENT_FAIL') && calls === 1) {
        const err = new Error('rate limit');
        err.status = 429;
        throw err;
      }
      if (prompt.includes('ALWAYS_FAIL')) {
        throw new Error('provider down');
      }
      if (prompt.includes('BAD_SCHEMA')) {
        return { wrong: true };
      }
      if (prompt.includes('SLOW_TIMEOUT')) {
        await new Promise((r) => setTimeout(r, 300));
        return { detectedLanguage: 'English', translatedText: 'too late' };
      }
      if (prompt.includes('into Hindi')) return { detectedLanguage: 'English', translatedText: 'मुझे चिंता है' };
      if (prompt.includes('into Telugu')) return { detectedLanguage: 'English', translatedText: 'నాకు ఆందోళనగా ఉంది' };
      if (prompt.includes('into Tamil')) return { detectedLanguage: 'English', translatedText: 'எனக்கு கவலையாக உள்ளது' };
      if (prompt.includes('into Hinglish')) return { detectedLanguage: 'English', translatedText: 'Mujhe tension ho rahi hai' };
      return { detectedLanguage: 'Hindi', translatedText: 'I feel worried' };
    },
  });

  // English -> Hindi / Telugu / Tamil / Hinglish
  const enHi = await mockSvc.translateMessage({ text: 'I feel worried', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  assert.equal(enHi.translationStatus, 'translated');
  assert.equal(enHi.translatedText, 'मुझे चिंता है');

  const enTe = await mockSvc.translateMessage({ text: 'I feel worried', sourceLanguage: 'English', targetLanguage: 'Telugu' });
  assert.equal(enTe.translatedText, 'నాకు ఆందోళనగా ఉంది');

  const enTa = await mockSvc.translateMessage({ text: 'I feel worried', sourceLanguage: 'English', targetLanguage: 'Tamil' });
  assert.equal(enTa.translatedText, 'எனக்கு கவலையாக உள்ளது');

  const enHing = await mockSvc.translateMessage({ text: 'I feel worried', sourceLanguage: 'English', targetLanguage: 'Hinglish' });
  assert.equal(enHing.translatedText, 'Mujhe tension ho rahi hai');

  // Hindi / Telugu / Tamil -> English
  for (const [src, txt] of [
    ['Hindi', 'मुझे चिंता है'],
    ['Telugu', 'నాకు ఆందోళనగా ఉంది'],
    ['Tamil', 'எனக்கு கவலையாக உள்ளது'],
  ]) {
    const res = await mockSvc.translateMessage({ text: txt, sourceLanguage: src, targetLanguage: 'English' });
    assert.equal(res.translationStatus, 'translated');
    assert.equal(res.translatedText, 'I feel worried');
  }

  // Same-language skips provider call
  const callsBeforeSkip = calls;
  const skipped = await mockSvc.translateMessage({ text: 'Just checking in', sourceLanguage: 'English', targetLanguage: 'English' });
  assert.equal(skipped.translationStatus, 'skipped_same_language');
  assert.equal(calls, callsBeforeSkip);

  // Empty & oversized messages
  const empty = await mockSvc.translateMessage({ text: '   ', targetLanguage: 'Hindi' });
  assert.equal(empty.translationStatus, 'skipped_empty');

  const oversized = await mockSvc.translateMessage({ text: 'a'.repeat(1001), targetLanguage: 'Hindi' });
  assert.equal(oversized.translationStatus, 'failed');

  // Transient failure retries once and succeeds
  calls = 0;
  const retried = await mockSvc.translateMessage({ text: 'TRANSIENT_FAIL check', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  assert.equal(retried.translationStatus, 'translated');
  assert.equal(calls, 2);

  // Provider failure returns honest failed fallback
  const failed = await mockSvc.translateMessage({ text: 'ALWAYS_FAIL check', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  assert.equal(failed.translationStatus, 'failed');
  assert.equal(failed.translatedText, null);
  assert.equal(failed.originalText, 'ALWAYS_FAIL check');

  // Invalid AI output rejected cleanly
  const badSchema = await mockSvc.translateMessage({ text: 'BAD_SCHEMA check', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  assert.equal(badSchema.translationStatus, 'failed');

  // Timeout handled cleanly
  const timedOut = await mockSvc.translateMessage({ text: 'SLOW_TIMEOUT check', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  assert.equal(timedOut.translationStatus, 'failed');
});

test('Real-time chat translates for recipient while preserving original and falling back safely', async () => {
  let shouldFail = false;
  const mockTranslationService = {
    async translateMessage({ text, sourceLanguage, targetLanguage }) {
      if (shouldFail) {
        return {
          originalText: text,
          translatedText: null,
          sourceLanguage,
          targetLanguage,
          translationStatus: 'failed',
          degraded: true,
        };
      }
      if (sourceLanguage === targetLanguage) {
        return {
          originalText: text,
          translatedText: null,
          sourceLanguage,
          targetLanguage,
          translationStatus: 'skipped_same_language',
          degraded: false,
        };
      }
      return {
        originalText: text,
        translatedText: 'నాకు పరీక్షల ఒత్తిడి ఉంది',
        sourceLanguage,
        targetLanguage,
        translationStatus: 'translated',
        degraded: false,
      };
    },
  };

  const server = await startTestServer({ translationService: mockTranslationService });
  try {
    const enUser = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });
    const teUser = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'Telugu' });
    const bystander = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'Hindi' });

    const sEn = await connectSocket(server.baseUrl, enUser.cookie);
    const sTe = await connectSocket(server.baseUrl, teUser.cookie);
    const sBy = await connectSocket(server.baseUrl, bystander.cookie);

    const start1 = onceEvent(sEn, 'chat-started');
    const start2 = onceEvent(sTe, 'chat-started');
    sEn.emit('request-chat', { peerId: teUser.session.sessionId });
    await Promise.all([start1, start2]);

    let bystanderSaw = false;
    sBy.on('chat-message', () => { bystanderSaw = true; });

    // Successful cross-language translation
    const msgP = onceEvent(sTe, 'chat-message');
    const ack = await new Promise((res) =>
      sEn.emit('chat-message', { text: 'I feel exam stress', language: 'English' }, res)
    );
    const received = await msgP;
    assert.equal(ack.ok, true);
    assert.equal(ack.translationStatus, 'translated');
    assert.equal(received.originalText, 'I feel exam stress');
    assert.equal(received.translatedText, 'నాకు పరీక్షల ఒత్తిడి ఉంది');
    assert.equal(received.sourceLanguage, 'English');
    assert.equal(received.targetLanguage, 'Telugu');
    assert.equal(bystanderSaw, false);

    // Translation failure falls back honestly to original
    shouldFail = true;
    const failMsgP = onceEvent(sTe, 'chat-message');
    const failAck = await new Promise((res) =>
      sEn.emit('chat-message', { text: 'Still here for you', language: 'English' }, res)
    );
    const failReceived = await failMsgP;
    assert.equal(failAck.ok, true);
    assert.equal(failAck.translationStatus, 'failed');
    assert.equal(failReceived.originalText, 'Still here for you');
    assert.equal(failReceived.translatedText, null);

    sEn.disconnect();
    sTe.disconnect();
    sBy.disconnect();
  } finally {
    await server.close();
  }
});

test('Voice transcription endpoint enforces auth, MIME, size, rate limit, and mocked Whisper success', async () => {
  let providerMode = 'ok';
  const mockSttService = createSttService({
    getConfig: () => ({
      provider: 'custom',
      apiUrl: 'https://mock-whisper.local/transcribe',
      apiKey: 'mock-key-never-exposed',
      model: 'whisper-1',
      timeoutMs: 3000,
      maxBytes: 1024, // small cap for fast test
      maxSeconds: 60,
    }),
    fetchFn: async () => {
      if (providerMode === 'fail') {
        return new Response('boom', { status: 500 });
      }
      return new Response(
        JSON.stringify({ text: 'Mujhe thoda stress ho raha hai', language: 'hi' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    },
  });

  const server = await startTestServer({ sttService: mockSttService });
  try {
    // 1. Unauthenticated rejected
    const unauth = await fetch(`${server.baseUrl}/api/v1/audio/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/webm' },
      body: Buffer.from('fake-audio'),
    });
    assert.equal(unauth.status, 401);

    const user = await createSession(server.baseUrl, { language: 'Hinglish' });

    // 2. Invalid MIME rejected
    const badMime = await fetch(`${server.baseUrl}/api/v1/audio/transcribe`, {
      method: 'POST',
      headers: { Cookie: user.cookie, 'Content-Type': 'text/plain' },
      body: 'not audio',
    });
    assert.equal(badMime.status, 400);

    // 3. Oversized audio rejected
    const big = await fetch(`${server.baseUrl}/api/v1/audio/transcribe`, {
      method: 'POST',
      headers: { Cookie: user.cookie, 'Content-Type': 'audio/webm' },
      body: Buffer.alloc(2048, 1),
    });
    assert.equal(big.status, 413);

    // 4. Successful mocked transcription (requiresReview = true)
    const ok = await fetch(`${server.baseUrl}/api/v1/audio/transcribe`, {
      method: 'POST',
      headers: { Cookie: user.cookie, 'Content-Type': 'audio/webm', 'X-Audio-Duration-Seconds': '5' },
      body: Buffer.from('fake-valid-audio-bytes'),
    });
    assert.equal(ok.status, 200);
    const okData = await ok.json();
    assert.equal(okData.transcript, 'Mujhe thoda stress ho raha hai');
    assert.equal(okData.requiresReview, true);

    // 5. Duration limit exceeded rejected (400)
    const tooLong = await fetch(`${server.baseUrl}/api/v1/audio/transcribe`, {
      method: 'POST',
      headers: { Cookie: user.cookie, 'Content-Type': 'audio/webm', 'X-Audio-Duration-Seconds': '95' },
      body: Buffer.from('fake-valid-audio-bytes'),
    });
    assert.equal(tooLong.status, 400);

    // 6. Provider failure handled gracefully without leaking API key
    providerMode = 'fail';
    const fail = await fetch(`${server.baseUrl}/api/v1/audio/transcribe`, {
      method: 'POST',
      headers: { Cookie: user.cookie, 'Content-Type': 'audio/webm' },
      body: Buffer.from('fake-valid-audio-bytes'),
    });
    assert.equal(fail.status, 502);
    const failText = await fail.text();
    assert.equal(failText.includes('mock-key-never-exposed'), false);

    // 7. Rate limiting (10/min)
    providerMode = 'ok';
    let got429 = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await fetch(`${server.baseUrl}/api/v1/audio/transcribe`, {
        method: 'POST',
        headers: { Cookie: user.cookie, 'Content-Type': 'audio/webm' },
        body: Buffer.from('fake-valid-audio-bytes'),
      });
      if (r.status === 429) { got429 = true; break; }
    }
    assert.equal(got429, true);
  } finally {
    await server.close();
  }
});

test('Audit: mid-session language change updates server translation target & concurrent messages stay distinct', async () => {
  const mockTranslationService = {
    async translateMessage({ text, sourceLanguage, targetLanguage }) {
      if (sourceLanguage === targetLanguage) {
        return { originalText: text, translatedText: null, sourceLanguage, targetLanguage, translationStatus: 'skipped_same_language', degraded: false };
      }
      return {
        originalText: text,
        translatedText: `[${targetLanguage}] ${text}`,
        sourceLanguage,
        targetLanguage,
        translationStatus: 'translated',
        degraded: false,
      };
    },
  };

  const server = await startTestServer({ translationService: mockTranslationService });
  try {
    const sender = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });
    const recipient = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'Telugu' });

    const sSender = await connectSocket(server.baseUrl, sender.cookie);
    const sRecip = await connectSocket(server.baseUrl, recipient.cookie);

    const start1 = onceEvent(sSender, 'chat-started');
    const start2 = onceEvent(sRecip, 'chat-started');
    sSender.emit('request-chat', { peerId: recipient.session.sessionId });
    await Promise.all([start1, start2]);

    // Recipient switches language from Telugu -> Hindi mid-session
    const langUpdatedP = onceEvent(sSender, 'peer-language-updated');
    const langAck = await new Promise((res) =>
      sRecip.emit('update-language', { language: 'Hindi' }, res)
    );
    assert.equal(langAck.ok, true);
    assert.equal(langAck.language, 'Hindi');
    assert.equal((await langUpdatedP).language, 'Hindi');

    // Subsequent messages translate to Hindi (not old Telugu) and simultaneous sends have distinct IDs
    const received = [];
    sRecip.on('chat-message', (m) => received.push(m));

    await Promise.all([
      new Promise((res) => sSender.emit('chat-message', { text: 'First message', language: 'English' }, res)),
      new Promise((res) => sSender.emit('chat-message', { text: 'Second message', language: 'English' }, res)),
    ]);

    assert.equal(received.length, 2);
    assert.notEqual(received[0].id, received[1].id);
    assert.ok(received.every((m) => m.targetLanguage === 'Hindi'));
    assert.ok(received.some((m) => m.translatedText === '[Hindi] First message'));
    assert.ok(received.some((m) => m.translatedText === '[Hindi] Second message'));

    sSender.disconnect();
    sRecip.disconnect();
  } finally {
    await server.close();
  }
});

test('Audit: translation cache keys include source/target/content and cap size at 200 entries', async () => {
  let providerCalls = 0;
  const svc = createTranslationService({
    isConfigured: () => true,
    generateJson: async (prompt) => {
      providerCalls += 1;
      const target = prompt.includes('into Tamil') ? 'Tamil' : 'Hindi';
      return { detectedLanguage: 'English', translatedText: `T-${providerCalls}-${target}` };
    },
  });

  // Same text, different target languages must NOT collide in cache
  const hi1 = await svc.translateMessage({ text: 'same text', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  const hi2 = await svc.translateMessage({ text: 'same text', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  const ta1 = await svc.translateMessage({ text: 'same text', sourceLanguage: 'English', targetLanguage: 'Tamil' });
  assert.equal(hi1.translatedText, hi2.translatedText);
  assert.equal(hi2.cached, true);
  assert.notEqual(ta1.translatedText, hi1.translatedText);
  assert.equal(providerCalls, 2);

  // Fill past 200 entries so oldest entry is evicted
  for (let i = 0; i < 205; i += 1) {
    await svc.translateMessage({ text: `unique-${i}`, sourceLanguage: 'English', targetLanguage: 'Hindi' });
  }
  const beforeEvictedRefetch = providerCalls;
  await svc.translateMessage({ text: 'same text', sourceLanguage: 'English', targetLanguage: 'Hindi' });
  assert.equal(providerCalls, beforeEvictedRefetch + 1);
});
