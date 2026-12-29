import test from 'node:test';
import assert from 'node:assert/strict';
import { io as ioClient } from 'socket.io-client';
import { createAppServer } from '../server/index.js';
import { MatchmakingService } from '../server/services/matchmakingService.js';
import { ChatRoom } from '../server/models/ChatRoom.js';
import { AnonymousSession } from '../server/models/AnonymousSession.js';
import { SafetyEvent } from '../server/models/SafetyEvent.js';

function startTestServer(reconnectGraceMs = 400) {
  const { httpServer, io, matchmaking } = createAppServer({ reconnectGraceMs });
  return new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const { port } = httpServer.address();
      const baseUrl = `http://127.0.0.1:${port}`;
      resolve({
        baseUrl,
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
  const cookie = res.headers.get('set-cookie') || '';
  assert.match(cookie, /safespeak_session=/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const data = await res.json();
  return { session: data.session, cookie: cookie.split(';')[0] };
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

test('Matchmaking prevents self-match, duplicate rooms, cross-topic, and blocked matches', () => {
  const mm = new MatchmakingService();
  mm.upsertSession({ sessionId: 'a', alias: 'A', language: 'English', topic: 'Stress & Anxiety', blockedSessionIds: [] }, 'sa');
  mm.upsertSession({ sessionId: 'b', alias: 'B', language: 'Hindi', topic: 'Stress & Anxiety', blockedSessionIds: [] }, 'sb');
  mm.upsertSession({ sessionId: 'c', alias: 'C', language: 'English', topic: 'Stress & Anxiety', blockedSessionIds: [] }, 'sc');
  mm.upsertSession({ sessionId: 'd', alias: 'D', language: 'English', topic: 'Body Image & Dysmorphia', blockedSessionIds: [] }, 'sd');

  // Same-language peer C ranked ahead of Hindi peer B
  const listA = mm.getCompatiblePeers('a');
  assert.equal(listA[0].id, 'c');
  assert.equal(listA[0].sameLanguage, true);
  assert.equal(listA.length, 2);

  // Self-match blocked
  assert.equal(mm.attemptMatch('a', 'a').ok, false);
  // Cross-topic blocked
  assert.equal(mm.attemptMatch('a', 'd').ok, false);

  // Simultaneous match: first succeeds, second fails
  const r1 = mm.attemptMatch('a', 'b');
  const r2 = mm.attemptMatch('a', 'c');
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);

  // Block prevents rematch after ending room
  mm.endRoom(r1.roomId);
  mm.blockPeer('a', 'b');
  assert.equal(mm.attemptMatch('a', 'b').ok, false);
  assert.equal(mm.attemptMatch('b', 'a').ok, false);
});

test('Phase 2 end-to-end anonymous chat lifecycle via HttpOnly cookie', async () => {
  const server = await startTestServer(500);
  try {
    const u1 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });
    const u2 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });
    const u3 = await createSession(server.baseUrl, { topic: 'Stress & Anxiety', language: 'English' });

    // Session restoration via HttpOnly cookie
    const meRes = await fetch(`${server.baseUrl}/api/v1/sessions/me`, {
      headers: { Cookie: u1.cookie },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.session.sessionId, u1.session.sessionId);

    const s1 = await connectSocket(server.baseUrl, u1.cookie);
    const s2 = await connectSocket(server.baseUrl, u2.cookie);
    const s3 = await connectSocket(server.baseUrl, u3.cookie);

    // Match u1 and u2
    const started1 = onceEvent(s1, 'chat-started');
    const started2 = onceEvent(s2, 'chat-started');
    s1.emit('request-chat', { peerId: u2.session.sessionId });
    const [r1, r2] = await Promise.all([started1, started2]);
    assert.equal(r1.roomId, r2.roomId);

    // Third user cannot inject into their room or receive messages
    let s3Received = false;
    s3.on('chat-message', () => { s3Received = true; });
    const s3Ack = await new Promise((res) => s3.emit('chat-message', { text: 'intruder' }, res));
    assert.equal(s3Ack.ok, false);

    // Real-time message delivery + ack + server timestamp + msgId
    const msgP = onceEvent(s2, 'chat-message');
    const ack1 = await new Promise((res) =>
      s1.emit('chat-message', { text: 'Hello friend', clientMsgId: 'c1', language: 'English' }, res)
    );
    const delivered = await msgP;
    assert.equal(ack1.ok, true);
    assert.equal(typeof ack1.id, 'string');
    assert.equal(typeof ack1.sentAt, 'string');
    assert.equal(delivered.text, 'Hello friend');
    assert.equal(delivered.id, ack1.id);
    assert.equal(s3Received, false);

    // Typing indicator
    const typingP = onceEvent(s2, 'typing');
    s1.emit('typing', { isTyping: true });
    assert.equal((await typingP).isTyping, true);

    // Invalid payload rejected
    const badAck = await new Promise((res) => s1.emit('chat-message', { text: 999 }, res));
    assert.equal(badAck.ok, false);

    // Crisis message triggers safety-alert & is NOT silently discarded
    const alertP = onceEvent(s1, 'safety-alert');
    const crisisMsgP = onceEvent(s2, 'chat-message');
    const crisisAck = await new Promise((res) =>
      s1.emit('chat-message', { text: 'నాకు చనిపోవాలి అనిపిస్తుంది', language: 'Telugu' }, res)
    );
    const alert = await alertP;
    const crisisDelivered = await crisisMsgP;
    assert.equal(crisisAck.ok, true);
    assert.equal(crisisAck.requiresHelpline, true);
    assert.equal(alert.requiresHelpline, true);
    assert.ok(Array.isArray(alert.helplines) && alert.helplines.length >= 1);
    assert.equal(crisisDelivered.text.includes('[REDACTED]'), true);

    // Disconnect & reconnect within grace window restores room
    const reconnectingP = onceEvent(s2, 'peer-status');
    s1.disconnect();
    assert.equal((await reconnectingP).status, 'reconnecting');

    const onlineAgainP = onceEvent(s2, 'peer-status');
    const s1Reconnected = ioClient(server.baseUrl, {
      reconnection: false,
      extraHeaders: { Cookie: u1.cookie },
    });
    const restoredP = onceEvent(s1Reconnected, 'chat-restored');
    const [restored, peerOnline] = await Promise.all([
      restoredP,
      onlineAgainP,
      onceEvent(s1Reconnected, 'connect'),
    ]);
    assert.equal(restored.roomId, r1.roomId);
    assert.equal(peerOnline.status, 'online');

    // Block peer ends room and prevents rematching
    const peerLeftP = onceEvent(s2, 'peer-left');
    const blockAck = await new Promise((res) => s1Reconnected.emit('block-peer', res));
    assert.equal(blockAck.ok, true);
    assert.equal((await peerLeftP).reason, 'blocked');

    const rematchErrP = onceEvent(s1Reconnected, 'match-error');
    s1Reconnected.emit('request-chat', { peerId: u2.session.sessionId });
    assert.ok(typeof (await rematchErrP) === 'string');

    // Close session -> cannot reconnect via Socket.IO
    const closeRes = await fetch(`${server.baseUrl}/api/v1/sessions/close`, {
      method: 'POST',
      headers: { Cookie: u1.cookie },
    });
    assert.equal(closeRes.status, 200);
    await assert.rejects(() => connectSocket(server.baseUrl, u1.cookie));

    // Rate limiting works
    let limitedCount = 0;
    const rejoin1 = onceEvent(s2, 'chat-started');
    const rejoin2 = onceEvent(s3, 'chat-started');
    s2.emit('request-chat', { peerId: u3.session.sessionId });
    await Promise.all([rejoin1, rejoin2]);
    for (let i = 0; i < 20; i++) {
      const a = await new Promise((res) => s2.emit('chat-message', { text: `msg ${i}` }, res));
      if (!a.ok && /rate limit/i.test(a.error || '')) limitedCount++;
    }
    assert.ok(limitedCount > 0, 'Expected rate limiter to block rapid messages');

    s2.disconnect();
    s3.disconnect();

    // Verify ZERO message body fields exist in MongoDB schemas
    for (const schema of [AnonymousSession.schema, ChatRoom.schema, SafetyEvent.schema]) {
      assert.equal('text' in schema.paths, false);
      assert.equal('message' in schema.paths, false);
      assert.equal('messages' in schema.paths, false);
      assert.equal('transcript' in schema.paths, false);
    }
  } finally {
    await server.close();
  }
});
