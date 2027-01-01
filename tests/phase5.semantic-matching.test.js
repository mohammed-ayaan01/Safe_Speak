import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioClient } from 'socket.io-client';
import { createAppServer } from '../server/index.js';
import {
  cosineSimilarity,
  createEmbeddingService,
  normalizeVector,
} from '../server/services/embeddingService.js';
import { SemanticMatchingService } from '../server/services/semanticMatchingService.js';
import { AnonymousSession } from '../server/models/AnonymousSession.js';
import { ChatRoom } from '../server/models/ChatRoom.js';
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

test('Cosine similarity math: identical, similar, orthogonal, opposite, invalid, mismatched', () => {
  assert.ok(Math.abs(cosineSimilarity([1, 2, 3], [1, 2, 3]) - 1) < 1e-9);
  assert.ok(Math.abs(cosineSimilarity([1, 0], [0, 1]) - 0) < 1e-9);
  assert.ok(Math.abs(cosineSimilarity([1, 0], [-1, 0]) - -1) < 1e-9);
  assert.ok(cosineSimilarity([1, 0.9], [1, 0.8]) > 0.99);
  assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), null);
  assert.equal(cosineSimilarity([0, 0], [0, 0]), null);
  assert.equal(cosineSimilarity([NaN, 1], [1, 1]), null);
  assert.equal(cosineSimilarity([], []), null);
  assert.equal(normalizeVector([0, 0]), null);
});

test('Embedding service: validation, normalization, timeout, outage, dimension check, caching', async () => {
  let calls = 0;
  const svc = createEmbeddingService({
    model: 'gemini-embedding-001',
    timeoutMs: 80,
    maxChars: 280,
    expectedDimension: 3,
    isConfigured: () => true,
    embedFn: async (text) => {
      calls += 1;
      if (text.includes('BAD_DIM')) return [1, 2];
      if (text.includes('BAD_VAL')) return [1, NaN, 3];
      if (text.includes('TIMEOUT')) {
        await new Promise((r) => setTimeout(r, 250));
        return [1, 0, 0];
      }
      if (text.includes('OUTAGE')) throw new Error('provider unavailable');
      return [3, 4, 0]; // norm = 5 -> normalized [0.6, 0.8, 0]
    },
  });

  assert.equal((await svc.generateEmbedding('   ')).status, 'invalid_input');
  assert.equal((await svc.generateEmbedding('a'.repeat(281))).status, 'invalid_input');
  assert.equal((await svc.generateEmbedding('BAD_DIM test')).status, 'invalid_dimension');
  assert.equal((await svc.generateEmbedding('BAD_VAL test')).status, 'invalid_vector');
  assert.equal((await svc.generateEmbedding('TIMEOUT test')).status, 'timeout');
  assert.equal((await svc.generateEmbedding('OUTAGE test')).status, 'failed');

  const ok1 = await svc.generateEmbedding('నాకు పరీక్షల ఒత్తిడి ఉంది');
  assert.equal(ok1.status, 'ok');
  assert.ok(Math.abs(ok1.vector[0] - 0.6) < 1e-9);
  assert.ok(Math.abs(ok1.vector[1] - 0.8) < 1e-9);

  // Cached hit avoids duplicate API call
  const callsBefore = calls;
  const ok2 = await svc.generateEmbedding('నాకు పరీక్షల ఒత్తిడి ఉంది');
  assert.equal(ok2.cached, true);
  assert.equal(calls, callsBefore);
});

test('Semantic matching: pairs similar concerns, rejects dissimilar under same topic, handles expiry', () => {
  const queue = new SemanticMatchingService({
    minSemanticThreshold: 0.72,
    fallbackThreshold: 0.5,
    queueTtlMs: 200,
    maxQueueSize: 50,
  });

  // Vectors representing: exam anxiety (A & B) vs college loneliness (C)
  queue.enqueue({ sessionId: 'A', topic: 'Stress & Anxiety', language: 'English', embedding: [0.95, 0.3, 0], embeddingModel: 'm1' });
  queue.enqueue({ sessionId: 'B', topic: 'Stress & Anxiety', language: 'Hindi', embedding: [0.94, 0.33, 0], embeddingModel: 'm1' });
  queue.enqueue({ sessionId: 'C', topic: 'Stress & Anxiety', language: 'English', embedding: [0, 0.1, 0.99], embeddingModel: 'm1' });

  // A matches B (strong semantic), NOT C (same broad topic/language but different meaning)
  const resA = queue.findBestMatch('A', { allowTopicFallback: false });
  assert.equal(resA.status, 'matched');
  assert.equal(resA.candidate.sessionId, 'B');
  assert.equal(resA.matchType, 'strong_semantic_match');

  // C gets no_suitable_match when semantic fallback disabled
  const resC = queue.findBestMatch('C', { allowTopicFallback: false });
  assert.equal(resC.status, 'no_suitable_match');

  // Missing concern embedding falls back honestly to topic_fallback
  queue.enqueue({ sessionId: 'D', topic: 'Stress & Anxiety', language: 'English', embedding: null, embeddingModel: null });
  const resD = queue.findBestMatch('D', { allowTopicFallback: true });
  assert.equal(resD.status, 'matched');
  assert.equal(resD.matchType, 'topic_fallback');

  // Queue expiration prunes entries
  queue.queue.get('A').expiresAt = Date.now() - 1;
  assert.equal(queue.getEntry('A'), null);
});

test('Socket.IO semantic matching: crisis safety blocks match, cleans embeddings, hides private descriptions', async () => {
  const embeddingMap = new Map([
    ['worried about failing university exams', [0.95, 0.31, 0]],
    ['overwhelmed by approaching semester examinations', [0.94, 0.34, 0]],
    ['lonely because no friends at college', [0, 0.05, 0.99]],
  ]);
  const mockEmbeddingService = {
    async generateEmbedding(text) {
      const vec = embeddingMap.get(text.toLowerCase()) || null;
      if (!vec) return { status: 'failed', vector: null, model: null };
      return { status: 'ok', vector: vec, model: 'gemini-embedding-001' };
    },
  };

  const semanticQueue = new SemanticMatchingService({
    minSemanticThreshold: 0.72,
    fallbackThreshold: 0.5,
  });

  const server = await startTestServer({ embeddingService: mockEmbeddingService, semanticQueue });
  try {
    const u1 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });
    const u2 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'Hindi' });
    const u3 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });
    const crisisUser = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });

    const s1 = await connectSocket(server.baseUrl, u1.cookie);
    const s2 = await connectSocket(server.baseUrl, u2.cookie);
    const s3 = await connectSocket(server.baseUrl, u3.cookie);
    const sCrisis = await connectSocket(server.baseUrl, crisisUser.cookie);

    // High-risk concern triggers crisis intervention instead of matching
    const alertP = onceEvent(sCrisis, 'safety-alert');
    const crisisAck = await new Promise((res) =>
      sCrisis.emit('find-semantic-match', { concernText: 'I want to hurt myself' }, res)
    );
    const alert = await alertP;
    assert.equal(crisisAck.ok, false);
    assert.equal(crisisAck.requiresHelpline, true);
    assert.equal(alert.requiresHelpline, true);
    assert.equal(semanticQueue.getEntry(crisisUser.session.sessionId), null);

    // u3 (loneliness) waits in queue
    const ack3 = await new Promise((res) =>
      s3.emit('find-semantic-match', { concernText: 'lonely because no friends at college' }, res)
    );
    assert.equal(ack3.status, 'waiting');

    // u1 (exams) joins -> does NOT match u3 (loneliness)
    const ack1 = await new Promise((res) =>
      s1.emit('find-semantic-match', { concernText: 'worried about failing university exams' }, res)
    );
    assert.equal(ack1.status, 'waiting');

    // u2 (semester exams) joins -> matches u1 (strong_semantic_match), hides descriptions & raw scores
    const started1 = onceEvent(s1, 'chat-started');
    const started2 = onceEvent(s2, 'chat-started');
    const ack2 = await new Promise((res) =>
      s2.emit('find-semantic-match', { concernText: 'overwhelmed by approaching semester examinations' }, res)
    );
    const [r1, r2] = await Promise.all([started1, started2]);
    assert.equal(ack2.status, 'matched');
    assert.equal(ack2.matchType, 'strong_semantic_match');
    assert.equal(r1.roomId, r2.roomId);
    assert.equal('similarityScore' in r1, false);
    assert.equal('concernText' in r1.peer, false);

    // Embeddings cleared immediately after matching
    assert.equal(semanticQueue.getEntry(u1.session.sessionId), null);
    assert.equal(semanticQueue.getEntry(u2.session.sessionId), null);

    // u3 cancels waiting -> removed cleanly
    const cancelAck = await new Promise((res) => s3.emit('cancel-match', res));
    assert.equal(cancelAck.ok, true);
    assert.equal(semanticQueue.getEntry(u3.session.sessionId), null);

    s1.disconnect();
    s2.disconnect();
    s3.disconnect();
    sCrisis.disconnect();

    // Verify ZERO embedding or concern description fields in MongoDB schemas
    for (const schema of [AnonymousSession.schema, ChatRoom.schema, SafetyEvent.schema]) {
      assert.equal('embedding' in schema.paths, false);
      assert.equal('concernText' in schema.paths, false);
      assert.equal('concernDescription' in schema.paths, false);
    }
  } finally {
    await server.close();
  }
});
