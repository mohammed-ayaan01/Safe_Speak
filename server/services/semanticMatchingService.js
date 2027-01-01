import { cosineSimilarity } from './embeddingService.js';

export const DEFAULT_MATCH_WEIGHTS = {
  semantic: 0.7,
  topic: 0.2,
  language: 0.1,
};

/**
 * Privacy-first, in-memory semantic matching queue for SafeSpeak (single-process MVP).
 *
 * - Stores ONLY ephemeral embeddings tied to temporary anonymous sessionIds.
 * - NEVER stores raw concern descriptions, chat histories, or PII.
 * - Clears embeddings on queue leave, match completion, TTL expiry, or session close.
 * - Never exposes raw similarity scores or another user's description to clients.
 */
export class SemanticMatchingService {
  constructor({
    weights = DEFAULT_MATCH_WEIGHTS,
    minSemanticThreshold = 0.72,
    fallbackThreshold = 0.5,
    queueTtlMs = 15 * 60 * 1000,
    maxQueueSize = 500,
  } = {}) {
    this.weights = weights;
    this.minSemanticThreshold = minSemanticThreshold;
    this.fallbackThreshold = fallbackThreshold;
    this.queueTtlMs = queueTtlMs;
    this.maxQueueSize = maxQueueSize;
    this.queue = new Map(); // sessionId -> { sessionId, topic, language, embedding, embeddingModel, enqueuedAt, expiresAt }
  }

  pruneExpired(now = Date.now()) {
    let removed = 0;
    for (const [sid, entry] of this.queue.entries()) {
      if (entry.expiresAt <= now) {
        this.queue.delete(sid);
        removed += 1;
      }
    }
    return removed;
  }

  enqueue({ sessionId, topic, language, embedding = null, embeddingModel = null }) {
    this.pruneExpired();
    if (!sessionId) return { ok: false, reason: 'Invalid session.' };

    // Evict oldest queue entry if bounded capacity reached
    if (!this.queue.has(sessionId) && this.queue.size >= this.maxQueueSize) {
      const oldestKey = this.queue.keys().next().value;
      this.queue.delete(oldestKey);
    }

    const now = Date.now();
    this.queue.set(sessionId, {
      sessionId,
      topic,
      language,
      embedding, // normalized float[] or null (never raw description text)
      embeddingModel,
      enqueuedAt: now,
      expiresAt: now + this.queueTtlMs,
    });
    return { ok: true };
  }

  remove(sessionId) {
    return this.queue.delete(sessionId);
  }

  getEntry(sessionId) {
    this.pruneExpired();
    return this.queue.get(sessionId) || null;
  }

  size() {
    this.pruneExpired();
    return this.queue.size;
  }

  /**
   * Computes a weighted score between requester and candidate.
   * Returns null if embeddings exist with mismatched model/dimensions and cannot be compared.
   */
  scorePair(reqEntry, candEntry, now = Date.now()) {
    const topicMatch = reqEntry.topic === candEntry.topic ? 1 : 0;
    const langMatch = reqEntry.language === candEntry.language ? 1 : 0;

    // Small bounded wait-time bonus (max +0.05 after 2 minutes)
    const waitedMs = Math.max(0, now - Math.min(reqEntry.enqueuedAt, candEntry.enqueuedAt));
    const waitBonus = Math.min(0.05, (waitedMs / 120_000) * 0.05);

    const hasBothEmbeddings =
      Array.isArray(reqEntry.embedding) &&
      Array.isArray(candEntry.embedding) &&
      reqEntry.embeddingModel === candEntry.embeddingModel;

    if (!hasBothEmbeddings) {
      return {
        comparableSemantic: false,
        semanticSimilarity: null,
        weightedScore: null,
        topicMatch,
        langMatch,
        matchType: topicMatch ? 'topic_fallback' : 'no_match',
      };
    }

    const rawCosine = cosineSimilarity(reqEntry.embedding, candEntry.embedding);
    if (rawCosine === null) {
      return {
        comparableSemantic: false,
        semanticSimilarity: null,
        weightedScore: null,
        topicMatch,
        langMatch,
        matchType: topicMatch ? 'topic_fallback' : 'no_match',
      };
    }

    // Clamp negative cosine similarities to 0 for matching score
    const clampedSim = Math.max(0, rawCosine);
    const weightedScore =
      clampedSim * this.weights.semantic +
      topicMatch * this.weights.topic +
      langMatch * this.weights.language +
      waitBonus;

    let matchType = 'no_suitable_match';
    if (clampedSim >= this.minSemanticThreshold) {
      matchType = 'strong_semantic_match';
    } else if (topicMatch && clampedSim >= this.fallbackThreshold) {
      matchType = 'topic_compatible_match';
    }

    return {
      comparableSemantic: true,
      semanticSimilarity: clampedSim,
      weightedScore,
      topicMatch,
      langMatch,
      matchType,
    };
  }

  /**
   * Finds the best eligible candidate from the queue for `sessionId`.
   * Applies early exit on a very strong semantic + same-language match.
   * Respects eligibility callback (availability, blocked list, active room checks).
   */
  findBestMatch(sessionId, { isEligible = () => true, allowTopicFallback = true } = {}) {
    this.pruneExpired();
    const reqEntry = this.queue.get(sessionId);
    if (!reqEntry) {
      return { status: 'not_in_queue', candidate: null, matchType: 'no_suitable_match' };
    }

    const now = Date.now();
    let bestSemantic = null;
    let bestTopicFallback = null;

    for (const candidate of this.queue.values()) {
      if (candidate.sessionId === sessionId) continue;
      if (!isEligible(candidate.sessionId)) continue;

      const score = this.scorePair(reqEntry, candidate, now);

      if (score.comparableSemantic) {
        if (score.matchType !== 'no_suitable_match') {
          if (!bestSemantic || score.weightedScore > bestSemantic.weightedScore) {
            bestSemantic = { candidate, ...score };
          }
          // Early exit when a very strong semantic + same-language + same-topic match is found
          if (
            score.matchType === 'strong_semantic_match' &&
            score.semanticSimilarity >= 0.9 &&
            score.langMatch === 1 &&
            score.topicMatch === 1
          ) {
            break;
          }
        }
      } else if (allowTopicFallback && score.topicMatch === 1) {
        if (!bestTopicFallback || score.langMatch > bestTopicFallback.langMatch) {
          bestTopicFallback = { candidate, ...score };
        }
      }
    }

    if (bestSemantic) {
      return {
        status: 'matched',
        candidate: bestSemantic.candidate,
        matchType: bestSemantic.matchType,
        weightedScore: bestSemantic.weightedScore,
        semanticSimilarity: bestSemantic.semanticSimilarity,
      };
    }

    if (bestTopicFallback) {
      return {
        status: 'matched',
        candidate: bestTopicFallback.candidate,
        matchType: 'topic_fallback',
        weightedScore: null,
        semanticSimilarity: null,
      };
    }

    return {
      status: 'no_suitable_match',
      candidate: null,
      matchType: 'no_suitable_match',
    };
  }
}
