import { z } from 'zod';
import { ALLOWED_LANGUAGES, ALLOWED_TOPICS } from '../config/constants.js';

export const LanguageSchema = z.enum(ALLOWED_LANGUAGES);
export const TopicSchema = z.enum(ALLOWED_TOPICS);

export const CreateSessionSchema = z.object({
  topic: TopicSchema,
  language: LanguageSchema,
  alias: z.string().trim().min(3).max(48).optional(),
});

export const SafetyCheckSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(1000, 'Message exceeds 1000 character limit'),
  language: LanguageSchema.optional(),
});

export const TranslateSchema = z.object({
  text: z.string().trim().min(1, 'Text cannot be empty').max(1000, 'Text exceeds 1000 character limit'),
  targetLang: LanguageSchema,
});

export const CompanionSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(1000, 'Message exceeds 1000 character limit'),
  topic: TopicSchema.optional(),
  targetLang: LanguageSchema.optional(),
  history: z
    .array(
      z.object({
        sender: z.enum(['user', 'ai']),
        text: z.string().max(1000),
      })
    )
    .max(6)
    .optional()
    .default([]),
});

export const ReportSchema = z.object({
  roomId: z.string().trim().min(1).max(128).optional(),
  category: z.enum(['self_harm', 'harassment', 'medical_risk', 'spam', 'other']).default('other'),
});

// Socket.IO event schemas
export const SocketRequestChatSchema = z.object({
  peerId: z.string().trim().min(1).max(128),
});

export const SocketChatMessageSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  language: LanguageSchema.optional(),
  clientMsgId: z.string().trim().max(64).optional(),
});

export const SocketTypingSchema = z.object({
  isTyping: z.boolean(),
});

export const SocketLanguageSchema = z.object({
  language: LanguageSchema,
});

export const SocketSemanticMatchSchema = z.object({
  concernText: z.string().trim().max(280).optional().default(''),
});

export const SocketReportSchema = z.object({
  category: z.enum(['self_harm', 'harassment', 'medical_risk', 'spam', 'other']).default('harassment'),
});
