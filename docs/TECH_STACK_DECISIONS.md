# SafeSpeak — Technology Stack Decisions (`TECH_STACK_DECISIONS.md`)

**Phase:** Phase 0 — Planning  
**Pricing Note:** No external API prices are hardcoded here because vendor pricing changes frequently. All cost tiers are marked **Verify current pricing before production budget approval**.

---

## 1. Recommended MVP Stack

| Layer | Selection | Status | Rationale |
|---|---|---|---|
| **Frontend** | React 18 + Vite 5 + Tailwind CSS 3 | Keep existing | Already implemented, fast DX, responsive UI, clean component structure. |
| **Backend** | Node.js (LTS) + Express 5 | Keep & modularize | Already installed; matches JS full-stack team workflow. |
| **Real-Time** | Socket.IO 4 | Keep & harden | Already wired; supports rooms, reconnects, acks, and future Redis adapter scaling. |
| **Database** | **MongoDB Atlas** (via Mongoose) | Add in Phase 1 | Best fit for TTL-expiring anonymous sessions, flexible schema evolution, and optional future vector search. |
| **AI (LLM + Embeddings)** | **Gemini API** (server-side `@google/genai` SDK) | Move server-side | Strong Indic/Hinglish multilingual support, structured JSON output, and unified SDK for translation, safety, companion, and embeddings. |
| **Speech-to-Text** | **Whisper** (API-hosted for MVP, e.g., Groq/OpenAI Whisper) + Browser Web Speech fallback | Add in Phase 3 | Accurate Hindi/Telugu/Tamil/Hinglish transcription without forcing GPU hosting on day 1. |
| **Validation** | `zod` | Add in Phase 1 | Lightweight, strict runtime schema validation for HTTP + Socket.IO payloads and Gemini JSON outputs. |
| **Security Middleware** | `helmet`, `express-rate-limit` (plus Socket.IO rate limiter) | Add in Phase 1 | Baseline HTTP headers and DoS/abuse protection. |

---

## 2. Database Evaluation: MongoDB vs. Firebase

| Criterion | MongoDB (Atlas + Mongoose) | Firebase (Firestore / RTDB) |
|---|---|---|
| **Fit with existing Express + Socket.IO server** | **Strong.** Single source of truth behind our Node server; no duplicated real-time transport. | **Redundant real-time layer.** Firestore listeners overlap with Socket.IO, adding complexity. |
| **Ephemeral data & auto-deletion (TTL)** | **Built-in native TTL indexes** (`expireAfterSeconds`) automatically purge `AnonymousSessions`, `MatchingMetadata`, and temporary `Messages`. | Requires Firestore TTL policies (available but less flexible for compound cleanup logic). |
| **Semantic Matching / Vectors** | **Atlas Vector Search** available natively inside the same cluster when ready for scale. | Requires external vector store or client/server Firestore vector search (more vendor-coupled). |
| **Privacy & Data Control** | Full backend control over what is written/redacted; easy to self-host MongoDB later if compliance requires. | Tighter coupling to Google Cloud/Firebase SDKs and IAM rules. |
| **Vendor Lock-In** | **Low.** Standard MongoDB protocol; portable to self-hosted or other managed hosts. | **High.** Proprietary query model, security rules, and triggers. |
| **Cost Predictability** | Predictable free/shared/dedicated cluster tiers (*verify current Atlas pricing*). | Pay-per-read/write/delete; high chatty safety/presence traffic can spike costs (*verify current Firestore pricing*). |
| **Anonymous Auth** | Simple server-signed ephemeral tokens stored as hashed IDs in `AnonymousSessions`. | Built-in Anonymous Auth is convenient, though still requires custom server validation with Socket.IO. |

**Recommendation:** **MongoDB Atlas** (with Mongoose and native TTL indexes). Avoid introducing Firebase just for auth or real-time when Express + Socket.IO already serve as the real-time gateway.

---

## 3. Gemini API Evaluation

| Use Case | Suitability | Advantages | Limitations / Mitigations |
|---|---|---|---|
| **Language Detection** | **High** | Handles Indic scripts (Devanagari, Telugu, Tamil) and Romanized code-mixed Hinglish/Tenglish well. | Adds latency if called separately. **Mitigation:** Combine language detection + translation in a single structured JSON call when possible. |
| **Translation (Tone-Preserving)** | **High** | Understands colloquial Indian English/Hinglish and emotional nuance better than literal word translators. | Potential hallucination or altered meaning on sensitive health terms. **Mitigation:** Show original text toggle + keep disclaimers clear. |
| **Health-Context & Emotion Classification** | **Medium–High** | Zero-shot/few-shot classification across nuanced peer-support categories without training custom ML models. | Cannot provide clinical diagnosis or guaranteed crisis recall. **Mitigation:** Pair with deterministic multilingual Tier 1 rules and fail-safe fallbacks. |
| **Semantic Matching (Embeddings)** | **High** | Embedding models represent meaning across languages (e.g., `"exam tension"` ↔ `"pariksha ka dar"`). | Verify exact current Gemini embedding model name/dimensions in official docs before coding. **Mitigation:** Store vectors with TTL; fall back to exact topic match if API fails. |

**Cost & Usage Considerations:**
- Use a fast, low-cost Flash-tier model for real-time safety + translation (*verify current Gemini API pricing and free-tier rate limits*).
- **Do not** send full chat history for every safety/translation call — send only the current message (plus minimal context window when needed for AI Companion).
- **Important Data Privacy Note:** Review vendor terms regarding whether free-tier API inputs may be used for model improvement. For production with real health-related conversations, use a **paid/no-training API tier** with appropriate data processing terms (*verify current Gemini API Terms of Service*).

**Alternatives:**
- Dedicated translation: Google Cloud Translation, Azure Translator, or IndicTrans2 (self-hosted, strong for Indic languages, less flexible for Hinglish emotional tone).
- Safety/Moderation: OpenAI Moderation API, Perspective API (limited Indic coverage), or self-hosted classifiers.

**Vendor Lock-In Risk:** **Medium.**  
**Mitigation:** Isolate all Gemini calls inside `server/services/aiOrchestrator.js` behind clean provider-agnostic interfaces (`detectAndTranslate`, `classifySafety`, `generateEmbedding`, `generateCompanionReply`).

---

**Embedding Model (Phase 5 Verified):** `gemini-embedding-001` via `@google/genai` `ai.models.embedContent({ model, contents })` (configurable via `GEMINI_EMBEDDING_MODEL`). See `docs/SEMANTIC_MATCHING.md`.

## 4. Whisper Speech-to-Text Evaluation

| Option | Pros | Cons | Recommendation |
|---|---|---|---|
| **Hosted Whisper API (e.g., OpenAI Whisper API / Groq Whisper)** | Fast setup, no GPU ops, strong multilingual accuracy (incl. Hindi/Telugu/Tamil/English accents). | External audio transmission (privacy consideration); per-minute usage cost (*verify current pricing*). | **Recommended for MVP** (with explicit user consent before recording & zero audio retention on our server). |
| **Self-Hosted `faster-whisper`** | Audio never leaves your infrastructure; strong privacy story. | Requires GPU/CPU sizing, model deployment ops, higher cold latency on CPU. | Consider for **production v2** if privacy requirements mandate on-prem STT. |
| **Browser Web Speech API (Current)** | Zero cost, zero backend load. | Inconsistent browser support (poor/none in Firefox), weak Hinglish/code-mixed accuracy, sends audio to browser vendor. | Keep only as a **graceful fallback** when Whisper is disabled or unavailable. |

---

## 5. Approved Decisions (Phase 1 Sign-Off)

1. **Database:** MongoDB Atlas with Mongoose (native TTL indexes).
2. **Package Manager:** `npm` (`package-lock.json` kept; `pnpm-lock.yaml` and `pnpm-workspace.yaml` removed after verifying no references).
3. **Speech-to-Text:** Configurable hosted Whisper-compatible API (`WHISPER_PROVIDER`, `WHISPER_API_URL`, `WHISPER_API_KEY`, `WHISPER_MODEL` in `.env.example`; implemented in Phase 3 via `server/services/sttService.js`, pending live credentials).
4. **Core Language Scope:** P0 = English, Hindi, Telugu, Tamil, Hinglish. P1 = Kannada, Bengali.
5. **Message Retention:** Peer chat messages remain ephemeral in memory by default (full chat conversations are not persisted).
6. **Express 5 Compatibility:** Verified during Phase 1 testing (`helmet`, `express-rate-limit`, `zod`, `mongoose`).
