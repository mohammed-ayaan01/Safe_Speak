# SafeSpeak — Semantic Matching (`SEMANTIC_MATCHING.md`)

**Phase:** Phase 5 — Semantic AI Peer Matching Engine  
**Status:** Implemented with mocked automated tests; live Gemini embedding verification pending `.env` (`GEMINI_API_KEY`).

---

## 1. Embedding Provider & Model
- **SDK:** `@google/genai` via `aiClient.models.embedContent({ model, contents })` (server-side only).
- **Default model:** `gemini-embedding-001` (configurable via `GEMINI_EMBEDDING_MODEL`).
- **Timeouts & retries:** `EMBEDDING_TIMEOUT_MS` (default `8000 ms`), max 1 retry on transient errors (`429`, `5xx`, timeout).
- **Caching:** Bounded in-memory dedup cache (`60 s` TTL, max `200` entries). Never persisted or logged.

## 2. Similarity Algorithm & Scoring Weights
- Vectors are L2-normalized (`normalizeVector`) and compared strictly via **cosine similarity** (never LLM-invented scores).
- Default configurable weights (`server/services/semanticMatchingService.js`):
  - **Semantic similarity:** `0.70` (primary signal, cosine clamped to `[0, 1]`)
  - **Topic compatibility:** `0.20` (supporting signal)
  - **Language compatibility:** `0.10` (supporting signal)
  - **Wait-time bonus:** up to `+0.05` after 2 minutes waiting (never overrides thresholds)
- Thresholds (configurable via `.env`):
  - `SEMANTIC_MIN_THRESHOLD` (default `0.72`): `strong_semantic_match`
  - `SEMANTIC_FALLBACK_THRESHOLD` (default `0.50`): `topic_compatible_match` (only if same topic)
  - Below threshold: `no_suitable_match` (does not force a match)
  - Missing/failed embedding: honest `topic_fallback` when eligible (never treats missing embedding as `0.0` similarity)

## 3. Privacy-First Queue & Concurrency
- **No permanent vector DB** and **no MongoDB embedding collection**.
- Active embeddings live strictly in bounded server-side memory (`maxQueueSize: 500`, `MATCH_QUEUE_TTL_MINUTES: 15`).
- Raw concern descriptions are discarded immediately after generating the embedding vector.
- Embeddings are deleted immediately on queue cancel, match completion, disconnect, or session close.
- **Safety first:** Phase 4 safety checks run on the concern description **before** embedding/matching. High-risk concerns (`severityLevel >= 3`) trigger crisis intervention instead of peer matching.
- **No leaks:** Raw similarity scores and other users' concern descriptions are never sent to peers.

## 4. Known Limitations
- **Single-process architecture:** Queue state is in memory only (horizontal scaling deferred to Phase 6).
- **No clinical guarantee:** Semantic similarity measures text similarity, not psychological or clinical compatibility.
- **Cross-language variance:** Multilingual embedding equivalence varies across Indic scripts and Romanized Hinglish.
- **External processing:** Submitted concern descriptions are transmitted to Gemini when `GEMINI_API_KEY` is configured.
