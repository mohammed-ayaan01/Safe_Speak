import { rateLimit } from 'express-rate-limit';

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please slow down and try again shortly.',
    },
  },
});

export const sessionLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many session creation attempts. Please wait a few minutes.',
    },
  },
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'AI request limit reached. Please pause briefly before sending more messages.',
    },
  },
});

export const audioLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Voice transcription limit reached. Please wait a moment before recording again.',
    },
  },
});

// Simple sliding-window per-socket rate limiter (in-memory)
export function createSocketRateLimiter({ maxEvents, windowMs }) {
  const buckets = new Map();

  return {
    allow(socketId) {
      const now = Date.now();
      const windowStart = now - windowMs;
      const timestamps = (buckets.get(socketId) || []).filter((t) => t > windowStart);
      if (timestamps.length >= maxEvents) {
        buckets.set(socketId, timestamps);
        return false;
      }
      timestamps.push(now);
      buckets.set(socketId, timestamps);
      return true;
    },
    remove(socketId) {
      buckets.delete(socketId);
    },
  };
}
