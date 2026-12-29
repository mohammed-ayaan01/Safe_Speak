import mongoose from 'mongoose';
import { ALLOWED_LANGUAGES, ALLOWED_TOPICS } from '../config/constants.js';

const AnonymousSessionSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    alias: { type: String, required: true, maxlength: 64 },
    emoji: { type: String, default: '🌱', maxlength: 8 },
    language: { type: String, required: true, enum: ALLOWED_LANGUAGES },
    topic: { type: String, required: true, enum: ALLOWED_TOPICS },
    status: {
      type: String,
      enum: ['active', 'waiting', 'in_room', 'closed', 'expired'],
      default: 'active',
      index: true,
    },
    currentRoomId: { type: String, default: null },
    blockedSessionIds: { type: [String], default: [] },
    lastActiveAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

// MongoDB TTL index: automatically deletes expired session documents
AnonymousSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
AnonymousSessionSchema.index({ status: 1, topic: 1 });

export const AnonymousSession =
  mongoose.models.AnonymousSession ||
  mongoose.model('AnonymousSession', AnonymousSessionSchema);
