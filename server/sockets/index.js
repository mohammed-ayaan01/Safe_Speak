import crypto from 'node:crypto';
import {
  SocketChatMessageSchema,
  SocketLanguageSchema,
  SocketReportSchema,
  SocketRequestChatSchema,
  SocketTypingSchema,
} from '../validation/schemas.js';
import { createSocketRateLimiter } from '../middleware/rateLimit.js';
import { extractTokenFromSocket } from '../middleware/auth.js';
import {
  blockPeerInSession,
  recordRoomCreated,
  recordRoomEnded,
  recordSafetyEvent,
  updateSessionLanguage,
  updateSessionRoom,
  verifySessionToken,
} from '../services/sessionService.js';
import { checkSafetyServerSide, translateTextServerSide } from '../services/aiOrchestrator.js';
import { CRISIS_HELPLINES } from '../config/constants.js';

const DEFAULT_RECONNECT_GRACE_MS = Number(process.env.RECONNECT_GRACE_MS || 30_000);

export function registerSocketHandlers(io, matchmaking, options = {}) {
  const reconnectGraceMs = Number.isFinite(options.reconnectGraceMs)
    ? options.reconnectGraceMs
    : DEFAULT_RECONNECT_GRACE_MS;
  const translateFn =
    typeof options.translationService?.translateMessage === 'function'
      ? (args) => options.translationService.translateMessage(args)
      : ({ text, sourceLanguage, targetLanguage }) =>
          translateTextServerSide(text, targetLanguage, sourceLanguage);

  const messageLimiter = createSocketRateLimiter({ maxEvents: 15, windowMs: 10_000 });
  const matchLimiter = createSocketRateLimiter({ maxEvents: 10, windowMs: 10_000 });

  function publishPeersForTopic(topic) {
    for (const p of matchmaking.bySessionId.values()) {
      if (p.topic === topic && p.online && !p.roomId && p.socketId) {
        io.to(p.socketId).emit('peer-list', matchmaking.getCompatiblePeers(p.sessionId));
      }
    }
  }

  async function endRoomForParticipant(participant, reason = 'user_left', status = 'ended') {
    if (!participant?.roomId) return;
    const roomId = participant.roomId;
    const topic = participant.topic;
    const affected = matchmaking.endRoom(roomId);

    for (const p of affected) {
      await updateSessionRoom(p.sessionId, null, 'active');
      if (p.socketId) {
        const sock = io.sockets.sockets.get(p.socketId);
        sock?.leave(roomId);
        io.to(p.socketId).emit('peer-left', { reason });
      }
    }

    await recordRoomEnded({ roomCode: roomId, reason, status });
    publishPeersForTopic(topic);
  }

  async function forceCloseSession(sessionId) {
    const p = matchmaking.getBySessionId(sessionId);
    if (!p) return;
    if (p.roomId) {
      await endRoomForParticipant(p, 'user_left');
    }
    const sockId = p.socketId;
    const topic = p.topic;
    matchmaking.removeSession(sessionId);
    if (sockId) {
      io.sockets.sockets.get(sockId)?.disconnect(true);
    }
    publishPeersForTopic(topic);
  }

  // Handshake authentication: HttpOnly cookie preferred, auth.token fallback for API clients
  io.use(async (socket, next) => {
    try {
      const token = extractTokenFromSocket(socket);
      if (!token) {
        return next(new Error('Missing session token.'));
      }
      const session = await verifySessionToken(token);
      if (!session) {
        return next(new Error('Invalid or expired session token.'));
      }
      socket.data.session = session;
      return next();
    } catch {
      return next(new Error('Authentication failed.'));
    }
  });

  io.on('connection', (socket) => {
    const session = socket.data.session;
    const { participant, restored } = matchmaking.upsertSession(session, socket.id);

    // If reconnecting within the grace window, rejoin the room & notify peer
    if (restored && participant.roomId) {
      socket.join(participant.roomId);
      const roomInfo = matchmaking.getRoomForSession(participant.sessionId);
      socket.emit('chat-restored', roomInfo);
      socket.to(participant.roomId).emit('peer-status', { status: 'online' });
    } else {
      socket.emit('peer-list', matchmaking.getCompatiblePeers(participant.sessionId));
      publishPeersForTopic(participant.topic);
    }

    socket.on('find-peers', () => {
      if (!matchLimiter.allow(socket.id)) {
        return socket.emit('match-error', 'Too many refresh requests. Please pause briefly.');
      }
      const current = matchmaking.getBySocket(socket.id);
      if (!current) return;
      socket.emit('peer-list', matchmaking.getCompatiblePeers(current.sessionId));
    });

    socket.on('register', () => {
      const current = matchmaking.getBySocket(socket.id);
      if (!current) return;
      if (current.roomId) {
        socket.join(current.roomId);
        socket.emit('chat-restored', matchmaking.getRoomForSession(current.sessionId));
        return;
      }
      socket.emit('peer-list', matchmaking.getCompatiblePeers(current.sessionId));
      publishPeersForTopic(current.topic);
    });

    socket.on('request-chat', async (payload) => {
      if (!matchLimiter.allow(socket.id)) {
        return socket.emit('match-error', 'Too many match requests. Please wait a moment.');
      }
      const parsed = SocketRequestChatSchema.safeParse(payload);
      if (!parsed.success) {
        return socket.emit('match-error', 'Invalid peer selection.');
      }

      const current = matchmaking.getBySocket(socket.id);
      if (!current) return;

      const match = matchmaking.attemptMatch(current.sessionId, parsed.data.peerId);
      if (!match.ok) {
        return socket.emit('match-error', match.reason);
      }

      const { roomId, topic, requester, peer } = match;
      io.sockets.sockets.get(requester.socketId)?.join(roomId);
      io.sockets.sockets.get(peer.socketId)?.join(roomId);

      await Promise.all([
        updateSessionRoom(requester.sessionId, roomId, 'in_room'),
        updateSessionRoom(peer.sessionId, roomId, 'in_room'),
        recordRoomCreated({
          roomCode: roomId,
          participantSessionIds: [requester.sessionId, peer.sessionId],
          topic,
        }),
      ]);

      io.to(requester.socketId).emit('chat-started', {
        roomId,
        peer: { id: peer.sessionId, alias: peer.alias, language: peer.language, emoji: peer.emoji, online: true },
      });
      io.to(peer.socketId).emit('chat-started', {
        roomId,
        peer: { id: requester.sessionId, alias: requester.alias, language: requester.language, emoji: requester.emoji, online: true },
      });
      publishPeersForTopic(topic);
    });

    socket.on('typing', (payload) => {
      const user = matchmaking.getBySocket(socket.id);
      if (!user?.roomId) return;
      const parsed = SocketTypingSchema.safeParse(payload);
      if (!parsed.success) return;
      socket.to(user.roomId).emit('typing', { isTyping: parsed.data.isTyping });
    });

    socket.on('update-language', async (payload, ack) => {
      const respond = typeof ack === 'function' ? ack : () => {};
      const user = matchmaking.getBySocket(socket.id);
      if (!user) return respond({ ok: false, error: 'Session not found.' });
      const parsed = SocketLanguageSchema.safeParse(payload);
      if (!parsed.success) {
        return respond({ ok: false, error: 'Unsupported language.' });
      }
      user.language = parsed.data.language;
      await updateSessionLanguage(user.sessionId, parsed.data.language);
      if (user.roomId) {
        socket.to(user.roomId).emit('peer-language-updated', { language: parsed.data.language });
      } else {
        publishPeersForTopic(user.topic);
      }
      return respond({ ok: true, language: parsed.data.language });
    });

    socket.on('chat-message', async (payload, ack) => {
      const respond = typeof ack === 'function' ? ack : () => {};

      if (!messageLimiter.allow(socket.id)) {
        return respond({ ok: false, error: 'Rate limit exceeded. Please slow down.' });
      }

      const user = matchmaking.getBySocket(socket.id);
      if (!user?.roomId) {
        return respond({ ok: false, error: 'Not in an active chat room.' });
      }

      const parsed = SocketChatMessageSchema.safeParse(payload);
      if (!parsed.success) {
        return respond({ ok: false, error: 'Invalid message payload.' });
      }

      // Authoritative server-side safety check before relay.
      // High-risk messages are NEVER silently discarded: crisis guidance is surfaced.
      const safety = await checkSafetyServerSide(parsed.data.text);

      if (safety.requiresHelpline) {
        await recordSafetyEvent({
          source: 'peer_chat',
          category: safety.category === 'none' ? 'self_harm' : safety.category,
          severity: safety.severity === 'none' ? 'high' : safety.severity,
          actionTaken: 'escalate_helpline',
          detectedBy: safety.detectedBy,
          language: parsed.data.language || user.language,
        });
        socket.emit('safety-alert', {
          category: safety.category,
          severity: safety.severity,
          requiresHelpline: true,
          helplines: CRISIS_HELPLINES,
        });
      }

      const msgId = crypto.randomUUID();
      const sentAt = new Date().toISOString();
      const peer = user.peerSessionId ? matchmaking.getBySessionId(user.peerSessionId) : null;
      const sourceLanguage = parsed.data.language || user.language;
      const targetLanguage = peer?.language || sourceLanguage;

      // Translate after Tier 1 safety check, only when needed, never discarding original text.
      const translation = await translateFn({
        text: safety.redactedText,
        sourceLanguage,
        targetLanguage,
      });

      const outgoing = {
        id: msgId,
        clientMsgId: parsed.data.clientMsgId || null,
        senderAlias: user.alias,
        language: translation.sourceLanguage || sourceLanguage,
        text: safety.redactedText,
        originalText: safety.redactedText,
        translatedText: translation.translatedText || null,
        sourceLanguage: translation.sourceLanguage || sourceLanguage,
        targetLanguage: translation.targetLanguage || targetLanguage,
        translationStatus: translation.translationStatus || 'unavailable',
        requiresHelpline: safety.requiresHelpline,
        sentAt,
      };

      // Ephemeral relay only — NEVER persisted to MongoDB or logged.
      socket.to(user.roomId).emit('chat-message', outgoing);

      return respond({
        ok: true,
        id: msgId,
        clientMsgId: parsed.data.clientMsgId || null,
        sentAt,
        redacted: !safety.isSafe,
        redactedText: safety.redactedText,
        requiresHelpline: safety.requiresHelpline,
        sourceLanguage: outgoing.sourceLanguage,
        targetLanguage: outgoing.targetLanguage,
        translationStatus: outgoing.translationStatus,
      });
    });

    socket.on('block-peer', async (ack) => {
      const respond = typeof ack === 'function' ? ack : () => {};
      const user = matchmaking.getBySocket(socket.id);
      if (!user) return respond({ ok: false, error: 'Session not found.' });

      if (user.peerSessionId) {
        matchmaking.blockPeer(user.sessionId, user.peerSessionId);
        await blockPeerInSession(user.tokenHash, user.peerSessionId);
      }

      await endRoomForParticipant(user, 'blocked', 'ended');
      return respond({ ok: true });
    });

    socket.on('report-peer', async (payload, ack) => {
      const respond = typeof ack === 'function' ? ack : () => {};
      const user = matchmaking.getBySocket(socket.id);
      if (!user) return respond({ ok: false, error: 'Session not found.' });

      const parsed = SocketReportSchema.safeParse(payload || {});
      const category = parsed.success ? parsed.data.category : 'harassment';

      if (user.peerSessionId) {
        matchmaking.blockPeer(user.sessionId, user.peerSessionId);
        await blockPeerInSession(user.tokenHash, user.peerSessionId);
      }

      await recordSafetyEvent({
        source: 'user_report',
        category,
        severity: 'medium',
        actionTaken: 'room_terminated',
        detectedBy: 'user_report',
        language: user.language || 'unknown',
      });

      await endRoomForParticipant(user, 'reported', 'terminated_safety');
      return respond({ ok: true });
    });

    socket.on('leave-chat', async () => {
      const user = matchmaking.getBySocket(socket.id);
      if (user?.roomId) {
        await endRoomForParticipant(user, 'user_left', 'ended');
      }
    });

    socket.on('disconnect', () => {
      messageLimiter.remove(socket.id);
      matchLimiter.remove(socket.id);

      const user = matchmaking.markOffline(socket.id);
      if (!user) return;

      if (user.roomId) {
        // Notify peer immediately that user is reconnecting within grace window
        io.to(user.roomId).emit('peer-status', { status: 'reconnecting' });
        user.disconnectTimer = setTimeout(async () => {
          if (!user.online && user.roomId) {
            await endRoomForParticipant(user, 'disconnect', 'ended');
            matchmaking.removeSession(user.sessionId);
          }
        }, reconnectGraceMs);
        user.disconnectTimer.unref?.();
      } else {
        publishPeersForTopic(user.topic);
      }
    });
  });

  return { forceCloseSession };
}
