import crypto from 'node:crypto';

/**
 * Deterministic in-memory matchmaking engine for Phase 2.
 * Matches waiting anonymous sessions strictly by:
 *   1. Exact discussion topic
 *   2. Language compatibility (same-language peers ranked first)
 *   3. Availability (online, not already in an active room, not closed)
 *   4. Bidirectional block-list exclusion
 *
 * Uses a synchronous lock set (`matchingLocks`) to prevent race conditions
 * during simultaneous `request-chat` calls.
 *
 * NOTE: Designed for a single Node.js process. Multi-instance horizontal scaling
 * requires shared state (e.g., Redis + Socket.IO Redis adapter) in Phase 6.
 */
export class MatchmakingService {
  constructor() {
    this.bySessionId = new Map(); // sessionId -> participant state
    this.sessionBySocket = new Map(); // socketId -> sessionId
    this.rooms = new Map(); // roomId -> { roomId, topic, participants: [sessionIdA, sessionIdB], createdAt }
    this.matchingLocks = new Set(); // sessionIds currently transitioning into a room
  }

  upsertSession(session, socketId) {
    const existing = this.bySessionId.get(session.sessionId);
    if (existing) {
      if (existing.disconnectTimer) {
        clearTimeout(existing.disconnectTimer);
        existing.disconnectTimer = null;
      }
      if (existing.socketId && existing.socketId !== socketId) {
        this.sessionBySocket.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.online = true;
      existing.alias = session.alias;
      existing.emoji = session.emoji || existing.emoji;
      existing.language = session.language;
      existing.topic = session.topic;
      for (const id of session.blockedSessionIds || []) {
        existing.blockedSessionIds.add(id);
      }
      this.sessionBySocket.set(socketId, session.sessionId);
      return { participant: existing, restored: Boolean(existing.roomId) };
    }

    const participant = {
      sessionId: session.sessionId,
      tokenHash: session.tokenHash,
      socketId,
      alias: session.alias,
      emoji: session.emoji || '🌱',
      language: session.language,
      topic: session.topic,
      online: true,
      roomId: null,
      peerSessionId: null,
      blockedSessionIds: new Set(session.blockedSessionIds || []),
      disconnectTimer: null,
    };
    this.bySessionId.set(session.sessionId, participant);
    this.sessionBySocket.set(socketId, session.sessionId);
    return { participant, restored: false };
  }

  getBySocket(socketId) {
    const sessionId = this.sessionBySocket.get(socketId);
    return sessionId ? this.bySessionId.get(sessionId) || null : null;
  }

  getBySessionId(sessionId) {
    return this.bySessionId.get(sessionId) || null;
  }

  getRoomForSession(sessionId) {
    const p = this.bySessionId.get(sessionId);
    if (!p?.roomId) return null;
    const room = this.rooms.get(p.roomId);
    if (!room) return null;
    const peer = this.bySessionId.get(p.peerSessionId);
    return {
      roomId: room.roomId,
      topic: room.topic,
      peer: peer
        ? {
            id: peer.sessionId,
            alias: peer.alias,
            language: peer.language,
            emoji: peer.emoji,
            online: peer.online,
          }
        : null,
    };
  }

  isBlocked(a, b) {
    return (
      a.blockedSessionIds.has(b.sessionId) ||
      b.blockedSessionIds.has(a.sessionId)
    );
  }

  getCompatiblePeers(sessionId) {
    const user = this.bySessionId.get(sessionId);
    if (!user || user.roomId) return [];

    const candidates = [];
    for (const candidate of this.bySessionId.values()) {
      if (candidate.sessionId === user.sessionId) continue;
      if (!candidate.online) continue;
      if (candidate.roomId) continue;
      if (this.matchingLocks.has(candidate.sessionId)) continue;
      if (candidate.topic !== user.topic) continue;
      if (this.isBlocked(user, candidate)) continue;

      const sameLanguage = candidate.language === user.language;
      candidates.push({
        id: candidate.sessionId,
        alias: candidate.alias,
        language: candidate.language,
        emoji: candidate.emoji,
        sameLanguage,
        online: true,
      });
    }

    // Prioritize same-language peers, keeping other compatible topic peers visible
    candidates.sort((a, b) => Number(b.sameLanguage) - Number(a.sameLanguage));
    return candidates;
  }

  /**
   * Atomically attempts to match requester with targetPeerId (sessionId or legacy socketId).
   * Prevents self-matching, duplicate rooms, blocked matches, and race conditions.
   */
  attemptMatch(requesterSessionId, targetPeerId) {
    const requester = this.bySessionId.get(requesterSessionId);
    // Support both sessionId (preferred) and legacy socketId lookup
    const peer =
      this.bySessionId.get(targetPeerId) || this.getBySocket(targetPeerId);

    if (!requester || !peer) {
      return { ok: false, reason: 'That peer is no longer available. Please choose another peer.' };
    }
    if (requester.sessionId === peer.sessionId) {
      return { ok: false, reason: 'You cannot match with your own session.' };
    }
    if (!requester.online || !peer.online) {
      return { ok: false, reason: 'That peer is currently offline.' };
    }
    if (requester.roomId || peer.roomId) {
      return { ok: false, reason: 'One of the participants is already in an active chat.' };
    }
    if (
      this.matchingLocks.has(requester.sessionId) ||
      this.matchingLocks.has(peer.sessionId)
    ) {
      return { ok: false, reason: 'Match already in progress. Please try again shortly.' };
    }
    if (requester.topic !== peer.topic) {
      return { ok: false, reason: 'Selected peer is discussing a different topic.' };
    }
    if (this.isBlocked(requester, peer)) {
      return { ok: false, reason: 'That peer is no longer available. Please choose another peer.' };
    }

    // Acquire synchronous locks before mutating state
    this.matchingLocks.add(requester.sessionId);
    this.matchingLocks.add(peer.sessionId);
    try {
      const roomId = `room:${crypto.randomUUID()}`;
      requester.roomId = roomId;
      requester.peerSessionId = peer.sessionId;
      peer.roomId = roomId;
      peer.peerSessionId = requester.sessionId;

      this.rooms.set(roomId, {
        roomId,
        topic: requester.topic,
        participants: [requester.sessionId, peer.sessionId],
        createdAt: new Date().toISOString(),
      });

      return {
        ok: true,
        roomId,
        topic: requester.topic,
        requester,
        peer,
      };
    } finally {
      this.matchingLocks.delete(requester.sessionId);
      this.matchingLocks.delete(peer.sessionId);
    }
  }

  blockPeer(sessionId, targetSessionId) {
    const user = this.bySessionId.get(sessionId);
    if (user && targetSessionId && targetSessionId !== sessionId) {
      user.blockedSessionIds.add(targetSessionId);
    }
  }

  endRoom(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    const affected = [];
    for (const sid of room.participants) {
      const p = this.bySessionId.get(sid);
      if (p) {
        p.roomId = null;
        p.peerSessionId = null;
        affected.push(p);
      }
    }
    this.rooms.delete(roomId);
    return affected;
  }

  markOffline(socketId) {
    const participant = this.getBySocket(socketId);
    if (!participant) return null;
    this.sessionBySocket.delete(socketId);
    // Ignore stale socket disconnect if user already reconnected on a newer socket
    if (participant.socketId !== socketId) return null;
    participant.online = false;
    participant.socketId = null;
    return participant;
  }

  removeSession(sessionId) {
    const p = this.bySessionId.get(sessionId);
    if (!p) return;
    if (p.disconnectTimer) {
      clearTimeout(p.disconnectTimer);
      p.disconnectTimer = null;
    }
    if (p.socketId) {
      this.sessionBySocket.delete(p.socketId);
    }
    this.bySessionId.delete(sessionId);
  }
}
