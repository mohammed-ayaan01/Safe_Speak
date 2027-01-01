import mongoose from 'mongoose';
import { ALLOWED_TOPICS } from '../config/constants.js';

const ChatRoomSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, unique: true, index: true },
    participantSessionIds: {
      type: [String],
      required: true,
      validate: (arr) => Array.isArray(arr) && arr.length === 2,
    },
    topic: { type: String, required: true, enum: ALLOWED_TOPICS },
    matchType: {
      type: String,
      enum: ['topic_exact', 'topic_fallback', 'topic_compatible_match', 'strong_semantic_match', 'semantic_vector'],
      default: 'topic_exact',
    },
    status: {
      type: String,
      enum: ['active', 'ended', 'terminated_safety'],
      default: 'active',
      index: true,
    },
    endedReason: {
      type: String,
      enum: ['user_left', 'disconnect', 'reported', 'blocked', 'expired', null],
      default: null,
    },
    endedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    versionKey: false,
  }
);

// Note: Peer message bodies are NOT stored here or anywhere in the DB (ephemeral by default).
ChatRoomSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ChatRoom =
  mongoose.models.ChatRoom || mongoose.model('ChatRoom', ChatRoomSchema);
