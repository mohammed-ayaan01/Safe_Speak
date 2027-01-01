import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { getDbStatus } from '../config/db.js';
import {
  CLOSED_ROOM_RETENTION_HOURS,
  SAFETY_EVENT_RETENTION_DAYS,
  generateAnonymousAlias,
} from '../config/constants.js';
import { AnonymousSession } from '../models/AnonymousSession.js';
import { ChatRoom } from '../models/ChatRoom.js';
import { SafetyEvent } from '../models/SafetyEvent.js';

// In-memory fallback used ONLY when MONGODB_URI is unconfigured in local dev/test
const memorySessions = new Map();

function hashToken(token) {
  return crypto.createHmac('sha256', env.sessionSecret).update(token).digest('hex');
}

function getExpiryDate() {
  return new Date(Date.now() + env.SESSION_MAX_TTL_MINUTES * 60 * 1000);
}

export async function createSession({ topic, language, alias: requestedAlias }) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const generated = generateAnonymousAlias();
  const alias = requestedAlias
    ? `${requestedAlias.replace(/[<>"'`]/g, '').trim().slice(0, 32) || generated.alias}`
    : generated.alias;
  const expiresAt = getExpiryDate();

  if (getDbStatus().connected) {
    const doc = await AnonymousSession.create({
      tokenHash,
      alias,
      emoji: generated.emoji,
      language,
      topic,
      status: 'active',
      expiresAt,
    });
    return {
      sessionId: doc._id.toString(),
      token: rawToken,
      alias: doc.alias,
      emoji: doc.emoji,
      language: doc.language,
      topic: doc.topic,
      expiresAt: doc.expiresAt.toISOString(),
    };
  }

  const sessionId = crypto.randomUUID();
  const record = {
    sessionId,
    tokenHash,
    alias,
    emoji: generated.emoji,
    language,
    topic,
    status: 'active',
    currentRoomId: null,
    blockedSessionIds: [],
    lastActiveAt: new Date(),
    expiresAt,
  };
  memorySessions.set(tokenHash, record);

  return {
    sessionId,
    token: rawToken,
    alias: record.alias,
    emoji: record.emoji,
    language: record.language,
    topic: record.topic,
    expiresAt: record.expiresAt.toISOString(),
  };
}

export async function verifySessionToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 32) {
    return null;
  }
  const tokenHash = hashToken(rawToken);

  if (getDbStatus().connected) {
    const doc = await AnonymousSession.findOne({
      tokenHash,
      status: { $nin: ['closed', 'expired'] },
      expiresAt: { $gt: new Date() },
    });
    if (!doc) return null;
    doc.lastActiveAt = new Date();
    await doc.save();
    return {
      sessionId: doc._id.toString(),
      tokenHash,
      alias: doc.alias,
      emoji: doc.emoji,
      language: doc.language,
      topic: doc.topic,
      status: doc.status,
      currentRoomId: doc.currentRoomId,
      blockedSessionIds: doc.blockedSessionIds || [],
      expiresAt: doc.expiresAt,
    };
  }

  const record = memorySessions.get(tokenHash);
  if (!record) return null;
  if (record.status === 'closed' || record.status === 'expired' || record.expiresAt <= new Date()) {
    memorySessions.delete(tokenHash);
    return null;
  }
  record.lastActiveAt = new Date();
  return { ...record, blockedSessionIds: [...(record.blockedSessionIds || [])] };
}

export async function blockPeerInSession(tokenHash, blockedSessionId) {
  if (!tokenHash || !blockedSessionId) return;
  if (getDbStatus().connected) {
    await AnonymousSession.updateOne(
      { tokenHash },
      { $addToSet: { blockedSessionIds: blockedSessionId } }
    );
    return;
  }
  const record = memorySessions.get(tokenHash);
  if (record && !record.blockedSessionIds.includes(blockedSessionId)) {
    record.blockedSessionIds.push(blockedSessionId);
  }
}

export async function updateSessionLanguage(sessionId, language) {
  if (!sessionId || !language) return;
  if (getDbStatus().connected) {
    await AnonymousSession.updateOne(
      { _id: sessionId },
      { $set: { language, lastActiveAt: new Date() } }
    ).catch(() => {});
    return;
  }
  for (const record of memorySessions.values()) {
    if (record.sessionId === sessionId) {
      record.language = language;
      record.lastActiveAt = new Date();
      break;
    }
  }
}

export async function updateSessionRoom(sessionId, roomId, status) {
  if (!sessionId) return;
  if (getDbStatus().connected) {
    await AnonymousSession.updateOne(
      { _id: sessionId },
      { $set: { currentRoomId: roomId, status } }
    ).catch(() => {});
    return;
  }
  for (const record of memorySessions.values()) {
    if (record.sessionId === sessionId) {
      record.currentRoomId = roomId;
      record.status = status;
      break;
    }
  }
}

export async function closeSession(tokenHash) {
  if (!tokenHash) return;
  if (getDbStatus().connected) {
    await AnonymousSession.updateOne(
      { tokenHash },
      { $set: { status: 'closed', currentRoomId: null } }
    );
    return;
  }
  memorySessions.delete(tokenHash);
}

export async function recordRoomCreated({ roomCode, participantSessionIds, topic }) {
  if (!getDbStatus().connected) return;
  const expiresAt = new Date(Date.now() + CLOSED_ROOM_RETENTION_HOURS * 60 * 60 * 1000);
  await ChatRoom.create({
    roomCode,
    participantSessionIds,
    topic,
    matchType: 'topic_exact',
    status: 'active',
    expiresAt,
  }).catch((err) => console.warn('[DB] Failed to record room metadata:', err.message));
}

export async function recordRoomEnded({ roomCode, reason = 'user_left', status = 'ended' }) {
  if (!getDbStatus().connected || !roomCode) return;
  const expiresAt = new Date(Date.now() + CLOSED_ROOM_RETENTION_HOURS * 60 * 60 * 1000);
  await ChatRoom.updateOne(
    { roomCode },
    { $set: { status, endedReason: reason, endedAt: new Date(), expiresAt } }
  ).catch((err) => console.warn('[DB] Failed to update room metadata:', err.message));
}

export async function recordSafetyEvent({
  source,
  category,
  severity,
  severityLevel = 0,
  confidenceBand = 'unknown',
  classificationStatus = 'degraded_rules_only',
  actionTaken,
  detectedBy,
  detectorVersion = 'rules-v2.0',
  language = 'unknown',
}) {
  if (!getDbStatus().connected) return;
  const expiresAt = new Date(Date.now() + SAFETY_EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  await SafetyEvent.create({
    source,
    category,
    severity,
    severityLevel,
    confidenceBand,
    classificationStatus,
    actionTaken,
    detectedBy,
    detectorVersion,
    language,
    expiresAt,
  }).catch((err) => console.warn('[DB] Failed to record anonymized safety event:', err.message));
}
