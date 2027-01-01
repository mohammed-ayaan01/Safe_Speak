import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CLIENT_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
  MONGODB_URI: z.string().trim().optional().default(''),
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-2.5-flash'),
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).default('gemini-embedding-001'),
  EMBEDDING_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  SEMANTIC_MIN_THRESHOLD: z.coerce.number().min(0).max(1).default(0.72),
  SEMANTIC_FALLBACK_THRESHOLD: z.coerce.number().min(0).max(1).default(0.5),
  MATCH_QUEUE_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
  MAX_CONCERN_CHARS: z.coerce.number().int().min(20).max(500).default(280),
  SESSION_SECRET: z.string().trim().optional().default(''),
  SESSION_IDLE_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(120),
  SESSION_MAX_TTL_MINUTES: z.coerce.number().int().min(30).max(10080).default(1440),
  // Configurable Whisper-compatible Speech-to-Text provider (Phase 3)
  WHISPER_PROVIDER: z.enum(['disabled', 'openai', 'groq', 'custom']).default('disabled'),
  WHISPER_API_URL: z.string().trim().optional().default(''),
  WHISPER_API_KEY: z.string().trim().optional().default(''),
  WHISPER_MODEL: z.string().trim().min(1).default('whisper-1'),
  WHISPER_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
  MAX_AUDIO_BYTES: z.coerce.number().int().min(1024).max(10 * 1024 * 1024).default(5 * 1024 * 1024),
  MAX_AUDIO_SECONDS: z.coerce.number().int().min(5).max(300).default(60),
});

export function loadEnv(source = process.env) {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`[Config] Invalid environment variables:\n${details}`);
  }

  const data = parsed.data;
  const warnings = [];
  const errors = [];

  if (data.NODE_ENV === 'production') {
    if (!data.MONGODB_URI) errors.push('MONGODB_URI is required in production.');
    if (!data.SESSION_SECRET || data.SESSION_SECRET.length < 32) {
      errors.push('SESSION_SECRET must be at least 32 characters in production.');
    }
    if (data.CLIENT_ORIGIN.includes('*')) {
      errors.push('CLIENT_ORIGIN cannot use wildcard "*" in production.');
    }
  } else {
    if (!data.MONGODB_URI) {
      warnings.push('MONGODB_URI is not set. Running without database persistence (in-memory session fallback active).');
    }
    if (!data.SESSION_SECRET || data.SESSION_SECRET.length < 32) {
      warnings.push('SESSION_SECRET is missing or shorter than 32 chars. Using an ephemeral runtime secret (sessions reset on restart).');
    }
  }

  if (!data.GEMINI_API_KEY) {
    warnings.push('GEMINI_API_KEY is not set. Server AI endpoints will use deterministic safety rules and local fallbacks.');
  }

  if (data.MONGODB_URI && !/^mongodb(\+srv)?:\/\//.test(data.MONGODB_URI)) {
    errors.push('MONGODB_URI must start with "mongodb://" or "mongodb+srv://".');
  }

  if (errors.length > 0) {
    throw new Error(`[Config] Environment validation failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  }

  const allowedOrigins = data.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    ...data,
    allowedOrigins,
    sessionSecret:
      data.SESSION_SECRET && data.SESSION_SECRET.length >= 32
        ? data.SESSION_SECRET
        : crypto.randomBytes(32).toString('hex'),
    warnings,
  };
}

export const env = loadEnv();
