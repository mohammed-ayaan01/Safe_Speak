# SafeSpeak — Development Roadmap (`DEVELOPMENT_ROADMAP.md`)

**Updated:** Phase 1.5 Stabilization & Verification  
**Status:** Phases 0 & 1 complete (Phase 1.5 verified; live MongoDB Atlas & Gemini credentials pending `.env` configuration).

---

## Roadmap Overview

```mermaid
flowchart LR
    P0["Phase 0: Discovery & Planning (Done)"]
    P1["Phase 1: Foundation & Infrastructure (Done)"]
    P15["Phase 1.5: Stabilization & Verification (Current)"]
    P2["Phase 2: Anonymous Real-Time Chat"]
    P3["Phase 3: Multilingual AI & Voice"]
    P4["Phase 4: AI Safety Engine"]
    P5["Phase 5: Semantic Matching"]
    P6["Phase 6: Production Readiness"]

    P0 --> P1 --> P15 --> P2 --> P3 --> P4 --> P5 --> P6
```

---

## Phase 0 — Discovery and Planning *(Complete)*
- Full repository audit, feature status matrix, and risk register.
- Functional and non-functional requirements (`PRODUCT_REQUIREMENTS.md`).
- System architecture, technology evaluation, security/privacy plan, AI safety design, and proposed database schema.

## Phase 1 — Foundation and Infrastructure *(Complete)*
- Modular Express 5 + Socket.IO 4 backend architecture (`config/`, `middleware/`, `models/`, `routes/`, `services/`, `sockets/`, `validation/`).
- Environment validation (`dotenv` + `zod`), allowlist CORS, Helmet, centralized error handling, rate limiting.
- MongoDB Atlas + Mongoose models with TTL indexes (`AnonymousSession`, `ChatRoom`, `SafetyEvent`); peer chat messages remain ephemeral.
- Server-side Gemini client (`@google/genai`), removal of `VITE_GEMINI_API_KEY` from frontend.
- Basic server-side Tier 1 safety rules (fixed Telugu `చనిపోవాలి` regex) and Socket.IO handshake auth foundation.
- Repo hygiene: standardized on `npm`, removed unused pnpm lock/workspace files, added `.env.example`.

## Phase 1.5 — Stabilization and Verification *(Complete — Pending Live `.env` Credentials)*
- Automated security, rate-limit, CORS, Socket.IO auth, payload validation, and privacy verification.
- Safe `npm audit fix` pass (no `--force`).
- Added 8 s timeout wrapper around Gemini API calls in `aiOrchestrator.js`.
- Aligned roadmap numbering across Phases 0–6.

## Phase 2 — Anonymous Real-Time Chat *(Awaiting Approval)*
- Harden 1:1 ephemeral room lifecycle: typing indicators wired in UI, delivery acknowledgments, reconnect recovery window, and report/block UI flow.
- Expand collision-safe server alias shuffling and graceful peer-left rematch UX.
- Full verification against live MongoDB Atlas (TTL expiration, reconnect, zero message persistence).

## Phase 3 — Multilingual AI and Voice *(Complete — Pending Live Provider Credentials)*
- Automatic source-language detection + manual override across P0 languages (`en`, `hi`, `te`, `ta`, `hinglish`); P1 (`kn`, `bn`) unchanged.
- Dedicated `translationService.js` with tone/meaning preservation, Hinglish distinction, same-language skip, bounded cache, 8 s timeout, max 1 transient retry, and Zod validation.
- Real-time Socket.IO integration delivering `originalText` + `translatedText` + `translationStatus` with per-message toggle and honest failure fallback.
- Configurable Whisper-compatible STT backend proxy (`/api/v1/audio/transcribe`), in-memory processing only, explicit user review before send.
- Browser `speechSynthesis` TTS playback replacing the old `setTimeout` stub.

## Phase 4 — AI Safety Engine *(Complete — Pending Live Gemini Verification)*
- Layer 1 (`safetyRules.js`): expanded multilingual rules with negation, quoted/third-party context, threats/violence, harassment, and unsafe medical advice patterns.
- Layer 2 (`safetyClassifier.js`): contextual Gemini classifier with strict Zod schema, 8 s timeout, max 1 transient retry, bounded dedup cache, and prompt-injection delimiters.
- Layer 3 (`safetyDecisionEngine.js`): separates classification from intervention across Levels 0–3 (`SAFE`, `LOW_CONCERN`, `ELEVATED_CONCERN`, `HIGH_RISK`), preserving Tier 1 fail-safe during AI outages.
- `crisisInterventionService.js`: region-aware resources (Tele-MANAS `14416`, ERSS `112` for India; `findahelpline.com` & local emergency guidance globally — never assumes India).
- Calm, non-judgmental contextual safety banners in `ChatRoom.jsx` (no internal confidence scores exposed, no false moderator claims).

## Phase 5 — Semantic Matching *(Complete — Pending Live Gemini Embedding Credentials)*
- `embeddingService.js`: verified `@google/genai` `models.embedContent` (`gemini-embedding-001`), L2 normalization, cosine similarity, timeout, bounded retry & dedup cache.
- `semanticMatchingService.js`: weighted scoring (`0.70` semantic / `0.20` topic / `0.10` language + bounded wait bonus), configurable thresholds, honest `topic_fallback`, bounded TTL in-memory queue (zero permanent vector storage).
- Phase 4 safety check runs on concern description before embedding; high-risk concerns trigger crisis support instead of peer matching.
- Optional 280-char concern input in `PeerSelection.jsx` with privacy notice, cancel/retry, and no raw scores or peer descriptions exposed.

## Phase 6 — Production Readiness *(Awaiting Approval)*
- Clean remaining unsupported marketing copy and verify all crisis helpline numbers.
- Accessibility audit (WCAG 2.1 AA basics, keyboard focus traps, `prefers-reduced-motion`).
- CI pipeline (lint, build, tests, `npm audit`), structured zero-PII logging, uptime/cost alerts.
- Production hosting with TLS/WSS, paid/no-training AI tier, Redis Socket.IO adapter for multi-instance scaling, and final security review.
