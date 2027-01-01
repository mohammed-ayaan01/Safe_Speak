import crypto from 'node:crypto';
import {
  SocketChatMessageSchema,
  SocketLanguageSchema,
  SocketReportSchema,
  SocketRequestChatSchema,
  SocketSemanticMatchSchema,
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
import {
  checkSafetyServerSide,
  generateEmbeddingServerSide,
  translateTextServerSide,
} from '../services/aiOrchestrator.js';
import { SemanticMatchingService } from '../services/semanticMatchingService.js';
import { env } from '../config/env.js';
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
  const safetyFn =
    typeof options.safetyService?.assessMessage === 'function'
      ? (args) => options.safetyService.assessMessage(args)
      : ({ text, language }) => checkSafetyServerSide(text, { language });
  const embeddingFn =
    typeof options.embeddingService?.generateEmbedding === 'function'
      ? (text) => options.embeddingService.generateEmbedding(text)
      : (text) => generateEmbeddingServerSide(text);
  const semanticQueue =
    options.semanticQueue ||
    new SemanticMatchingService({
      minSemanticThreshold: env.SEMANTIC_MIN_THRESHOLD,
      fallbackThreshold: env.SEMANTIC_FALLBACK_THRESHOLD,
      queueTtlMs: env.MATCH_QUEUE_TTL_MINUTES * 60 * 1000,
    });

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
    semanticQueue.remove(sessionId);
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
        const qEntry = semanticQueue.getEntry(user.sessionId);
        if (qEntry) {
          qEntry.language = parsed.data.language;
        }
        publishPeersForTopic(user.topic);
      }
      return respond({ ok: true, language: parsed.data.language });
    });

    socket.on('cancel-match', (ack) => {
      const respond = typeof ack === 'function' ? ack : () => {};
      const current = matchmaking.getBySocket(socket.id);
      if (current) {
        semanticQueue.remove(current.sessionId);
      }
      return respond({ ok: true, status: 'cancelled' });
    });

    socket.on('find-semantic-match', async (payload, ack) => {
      const respond = typeof ack === 'function' ? ack : () => {};
      if (!matchLimiter.allow(socket.id)) {
        return respond({ ok: false, error: 'Too many match requests. Please wait a moment.' });
      }
      const current = matchmaking.getBySocket(socket.id);
      if (!current) return respond({ ok: false, error: 'Session not found.' });
      if (current.roomId) return respond({ ok: false, error: 'Already in an active chat.' });

      const parsed = SocketSemanticMatchSchema.safeParse(payload || {});
      if (!parsed.success) {
        return respond({ ok: false, error: 'Concern description is too long or invalid.' });
      }

      const concernText = parsed.data.concernText || '';
      let embedding = null;
      let embeddingModel = null;
      let embeddingStatus = 'skipped';

      if (concernText) {
        // Phase 4 safety check ALWAYS runs first and remains authoritative.
        // High-risk concerns receive crisis support instead of peer matching.
        const safety = await safetyFn({ text: concernText, language: current.language });
        if (safety.severityLevel >= 3) {
          await recordSafetyEvent({
            source: 'peer_chat',
            category: safety.category || 'self_harm',
            severity: safety.severity || 'high',
            severityLevel: safety.severityLevel,
            confidenceBand: safety.confidenceBand || 'unknown',
            classificationStatus: safety.classificationStatus || 'degraded_rules_only',
            actionTaken: safety.action || 'crisis_intervention',
            detectedBy: safety.detectedBy || 'rule_tier1',
            detectorVersion: safety.detectorVersion || 'rules-v2.0',
            language: current.language,
          });
          socket.emit('safety-alert', {
            category: safety.category,
            severityLevel: safety.severityLevel,
            action: safety.action,
            requiresHelpline: true,
            message: safety.intervention?.message || null,
            resources: safety.intervention?.resources || CRISIS_HELPLINES,
            degradedNotice: safety.intervention?.degradedNotice || null,
            helplines: safety.intervention?.resources || CRISIS_HELPLINES,
          });
          semanticQueue.remove(current.sessionId);
          return respond({
            ok: false,
            status: 'crisis_support_triggered',
            requiresHelpline: true,
            error: 'Please review the support resources provided before continuing.',
          });
        }

        // Reuse existing embedding if user retries while already queued with same topic
        const existingEntry = semanticQueue.getEntry(current.sessionId);
        if (existingEntry?.embedding && existingEntry.embeddingModel) {
          embedding = existingEntry.embedding;
          embeddingModel = existingEntry.embeddingModel;
          embeddingStatus = 'reused';
        } else {
          const embRes = await embeddingFn(concernText);
          embeddingStatus = embRes.status;
          if (embRes.status === 'ok' && embRes.vector) {
            embedding = embRes.vector;
            embeddingModel = embRes.model;
          }
        }
      }

      // Raw concernText is discarded here; only ephemeral normalized vector enters the queue.
      semanticQueue.enqueue({
        sessionId: current.sessionId,
        topic: current.topic,
        language: current.language,
        embedding,
        embeddingModel,
      });

      const search = semanticQueue.findBestMatch(current.sessionId, {
        allowTopicFallback: !embedding || embeddingStatus !== 'ok',
        isEligible: (candSessionId) => {
          const cand = matchmaking.getBySessionId(candSessionId);
          if (!cand || !cand.online || cand.roomId) return false;
          if (cand.sessionId === current.sessionId) return false;
          if (matchmaking.isBlocked(current, cand)) return false;
          return true;
        },
      });

      if (search.status !== 'matched' || !search.candidate) {
        return respond({
          ok: true,
          status: 'waiting',
          matchType: 'no_suitable_match',
          embeddingStatus,
        });
      }

      const match = matchmaking.attemptMatch(current.sessionId, search.candidate.sessionId);
      if (!match.ok) {
        return respond({
          ok: true,
          status: 'waiting',
          matchType: 'no_suitable_match',
          embeddingStatus,
        });
      }

      // Clear both embeddings immediately after matching (never retained longer than needed)
      semanticQueue.remove(match.requester.sessionId);
      semanticQueue.remove(match.peer.sessionId);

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

      // Never expose raw similarity scores or another user's concern description.
      io.to(requester.socketId).emit('chat-started', {
        roomId,
        matchType: search.matchType,
        peer: { id: peer.sessionId, alias: peer.alias, language: peer.language, emoji: peer.emoji, online: true },
      });
      io.to(peer.socketId).emit('chat-started', {
        roomId,
        matchType: search.matchType,
        peer: { id: requester.sessionId, alias: requester.alias, language: requester.language, emoji: requester.emoji, online: true },
      });
      publishPeersForTopic(topic);

      return respond({
        ok: true,
        status: 'matched',
        roomId,
        matchType: search.matchType,
        embeddingStatus,
      });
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

      const sourceLanguage = parsed.data.language || user.language;
      // Authoritative 3-layer server-side safety check before translation/relay.
      // High-risk messages are NEVER silently discarded.
      const safety = await safetyFn({ text: parsed.data.text, language: sourceLanguage });

      if (safety.severityLevel >= 2) {
        await recordSafetyEvent({
          source: 'peer_chat',
          category: safety.category || 'other',
          severity: safety.severity || 'medium',
          severityLevel: safety.severityLevel,
          confidenceBand: safety.confidenceBand || 'unknown',
          classificationStatus: safety.classificationStatus || 'degraded_rules_only',
          actionTaken: safety.action || 'warn_and_support',
          detectedBy: safety.detectedBy || 'rule_tier1',
          detectorVersion: safety.detectorVersion || 'rules-v2.0',
          language: sourceLanguage,
        });

        // Send calm, non-judgmental safety guidance (no internal confidence scores exposed)
        socket.emit('safety-alert', {
          category: safety.category,
          severityLevel: safety.severityLevel,
          action: safety.action,
          requiresHelpline: Boolean(safety.requiresHelpline),
          message: safety.intervention?.message || null,
          resources: safety.intervention?.resources || (safety.requiresHelpline ? CRISIS_HELPLINES : []),
          degradedNotice: safety.intervention?.degradedNotice || null,
          helplines: safety.requiresHelpline ? (safety.intervention?.resources || CRISIS_HELPLINES) : [],
        });
      }

      const msgId = crypto.randomUUID();
      const sentAt = new Date().toISOString();
      const peer = user.peerSessionId ? matchmaking.getBySessionId(user.peerSessionId) : null;
      const targetLanguage = peer?.language || sourceLanguage;

      // Translate after safety check, only when needed, never discarding original text.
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
        requiresHelpline: Boolean(safety.requiresHelpline),
        safetyWarning:
          safety.severityLevel >= 2
            ? {
                category: safety.category,
                severityLevel: safety.severityLevel,
                action: safety.action,
                message: safety.intervention?.message || null,
              }
            : null,
        classificationStatus: safety.classificationStatus || 'degraded_rules_only',
        sentAt,
      };

      // Ephemeral relay only — NEVER persisted to MongoDB or logged.
      socket.to(user.roomId).emit('chat-message', outgoing);

      return respond({
        ok: true,
        id: msgId,
        clientMsgId: parsed.data.clientMsgId || null,
        sentAt,
        redacted: !safety.isSafe && safety.severityLevel >= 3,
        redactedText: safety.redactedText,
        requiresHelpline: Boolean(safety.requiresHelpline),
        severityLevel: safety.severityLevel,
        safetyAction: safety.action,
        classificationStatus: safety.classificationStatus || 'degraded_rules_only',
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
            semanticQueue.remove(user.sessionId);
            matchmaking.removeSession(user.sessionId);
          }
        }, reconnectGraceMs);
        user.disconnectTimer.unref?.();
      } else {
        semanticQueue.remove(user.sessionId);
        publishPeersForTopic(user.topic);
      }
    });
  });

  return { forceCloseSession };
}
