import { normalizeForSafety } from './safetyRules.js';

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_MAX_CHARS = 280;
const CACHE_TTL_MS = 60_000;
const CACHE_MAX_ENTRIES = 200;

function isTransientError(err) {
  const msg = String(err?.message || '').toLowerCase();
  const status = err?.status || err?.statusCode;
  return (
    status === 429 ||
    status >= 500 ||
    msg.includes('timeout') ||
    msg.includes('rate limit') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

/**
 * Validates that a value is a non-empty array of finite numbers.
 */
export function isValidVector(vec) {
  if (!Array.isArray(vec) || vec.length === 0) return false;
  for (let i = 0; i < vec.length; i += 1) {
    if (typeof vec[i] !== 'number' || !Number.isFinite(vec[i])) return false;
  }
  return true;
}

/**
 * L2-normalizes a numeric vector. Returns null if invalid or zero-norm.
 */
export function normalizeVector(vec) {
  if (!isValidVector(vec)) return null;
  let sumSq = 0;
  for (let i = 0; i < vec.length; i += 1) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0 || !Number.isFinite(norm)) return null;
  return vec.map((v) => v / norm);
}

/**
 * Computes cosine similarity between two numeric vectors.
 * Returns a value in [-1, 1], or null if vectors are invalid, mismatched in dimension, or zero-norm.
 */
export function cosineSimilarity(vecA, vecB) {
  if (!isValidVector(vecA) || !isValidVector(vecB)) return null;
  if (vecA.length !== vecB.length) return null;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0 || !Number.isFinite(denom)) return null;
  const raw = dot / denom;
  return Math.max(-1, Math.min(1, raw));
}

export function createEmbeddingService({
  embedFn,
  isConfigured = () => false,
  model = 'gemini-embedding-001',
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxChars = DEFAULT_MAX_CHARS,
  expectedDimension = null,
} = {}) {
  const cache = new Map(); // bounded short-TTL in-memory dedup cache (never persisted or logged)

  function getCached(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  function setCached(key, value) {
    if (cache.size >= CACHE_MAX_ENTRIES) {
      cache.delete(cache.keys().next().value);
    }
    cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  async function callWithTimeoutAndRetry(text) {
    let lastError;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let timer;
      try {
        const timeoutPromise = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('EMBEDDING_TIMEOUT')), timeoutMs);
        });
        return await Promise.race([embedFn(text), timeoutPromise]);
      } catch (err) {
        lastError = err;
        if (attempt === 0 && isTransientError(err)) {
          continue;
        }
        break;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Generates a normalized embedding vector from an explicitly submitted concern description.
   * Never logs the raw text or resulting vector.
   */
  async function generateEmbedding(rawText) {
    const clean = normalizeForSafety(rawText);
    if (!clean) {
      return { status: 'invalid_input', vector: null, model: null, error: 'Concern description is empty.' };
    }
    if (clean.length > maxChars) {
      return {
        status: 'invalid_input',
        vector: null,
        model: null,
        error: `Concern description must be ${maxChars} characters or fewer.`,
      };
    }

    if (!isConfigured() || typeof embedFn !== 'function') {
      return { status: 'unavailable', vector: null, model: null };
    }

    const cacheKey = `${model}|${clean}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return { status: 'ok', vector: cached, model, cached: true };
    }

    try {
      const rawVec = await callWithTimeoutAndRetry(clean);
      if (!isValidVector(rawVec)) {
        return { status: 'invalid_vector', vector: null, model };
      }
      if (expectedDimension !== null && rawVec.length !== expectedDimension) {
        return { status: 'invalid_dimension', vector: null, model };
      }
      const normalized = normalizeVector(rawVec);
      if (!normalized) {
        return { status: 'invalid_vector', vector: null, model };
      }
      setCached(cacheKey, normalized);
      return { status: 'ok', vector: normalized, model };
    } catch (err) {
      return {
        status: err?.message === 'EMBEDDING_TIMEOUT' ? 'timeout' : 'failed',
        vector: null,
        model,
      };
    }
  }

  return {
    generateEmbedding,
    getModel: () => model,
    getCacheSize: () => cache.size,
  };
}
