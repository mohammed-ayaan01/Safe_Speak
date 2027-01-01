# SafeSpeak — Product Requirements Document (`PRODUCT_REQUIREMENTS.md`)

**Phase:** Phase 0 — Planning  
**Priority Legend:**
- **P0:** Must-have for MVP launch (safety, privacy, core chat, core multilingual bridge).
- **P1:** Important post-MVP / v1.1 enhancement (semantic matching depth, Whisper voice, advanced moderation).
- **P2:** Future scale / polish (TTS playback, analytics dashboards, group rooms, multi-region).

---

## 1. Functional Requirements

> **Phase 4 Status:** FR-017 through FR-022 implemented via `safetyRules.js`, `safetyClassifier.js`, `safetyDecisionEngine.js`, and `crisisInterventionService.js` (automated mock tests passing; live Gemini verification pending `.env`).

> **Phase 5 Status:** FR-023 through FR-025 implemented via `embeddingService.js` and `semanticMatchingService.js` (automated mocked tests passing; live Gemini embedding verification pending `.env`).

### 1.1 Anonymous Session Management

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-001 | Generate a server-signed temporary anonymous session ID and unique alias (no email, phone, name, or profile picture). | **P0** | Replaces client-only `crypto.randomUUID()` and 8 static aliases. |
| FR-002 | Allow users to shuffle/regenerate their alias before entering a room. | **P1** | Must maintain collision resistance via server registry/suffix. |
| FR-003 | Automatically expire inactive sessions after a configurable TTL (e.g., 2 hours idle / 24 hours max) and invalidate session tokens on explicit leave. | **P0** | Purge ephemeral session metadata on expiry. |
| FR-004 | Support optional session preference storage (preferred language, selected topic) scoped only to the temporary session. | **P0** | No cross-session identity tracking. |

### 1.2 Real-Time Messaging & Chat Room Management

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-005 | Deliver real-time 1:1 messages between matched peers over authenticated Socket.IO connections. | **P0** | Validate sender belongs to the target `roomId`. |
| FR-006 | Provide room lifecycle events: join, leave, peer disconnected, peer typing indicator, and message delivery acknowledgment. | **P0** | Fix current missing ack/typing events. |
| FR-007 | Support room teardown and automatic ephemeral cleanup when either user leaves or session expires. | **P0** | Notify remaining peer gracefully with option to rematch. |
| FR-008 | Provide a graceful reconnect window (e.g., 60s) for transient mobile network drops without wiping in-session UI state. | **P1** | Current code wipes messages on re-effect or disconnects immediately. |
| FR-009 | Provide user controls to report or block a peer and immediately exit the room. | **P0** | Essential for peer-to-peer abuse prevention. |
| FR-010 | Support AI Support Companion mode when no peer is available or user prefers private reflection. | **P1** | Strictly routed through backend with non-diagnostic guardrails. |

### 1.3 Multilingual Communication

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-011 | Support core languages: Hindi (`hi`), Telugu (`te`), Tamil (`ta`), Hinglish (`hinglish`), and English (`en`). | **P0** | Kannada (`kn`) and Bengali (`bn`) can remain **P1** if already in UI copy. |
| FR-012 | Automatically detect source language of each incoming message on the backend. | **P0** | Handle code-mixed text (e.g., Hinglish, Tanglish, Tenglish). |
| FR-013 | Translate messages between sender and receiver languages while preserving meaning, colloquial tone, and emotional context. | **P0** | Executed server-side via AI Orchestration Layer. |
| FR-014 | Allow users to view the original text alongside the translated text and toggle display preference. | **P1** | Aids clarity when automated translation is imperfect. |
| FR-015 | Localize all core UI chrome (nav, onboarding, chat, SOS modal, disclaimers) into the 5 core languages. | **P1** | Currently only `Navbar` and `Hero` use `translations.js`. |
| FR-016 | Cache identical short phrase translations (in-memory/TTL) to reduce latency and API cost without logging sensitive long messages. | **P2** | Only for non-sensitive/system phrases or bounded ephemeral cache. |

### 1.4 AI Safety & Moderation

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-017 | Run server-side hybrid safety screening (deterministic multilingual rules + AI classifier) on **every** message before delivery to a peer or AI companion. | **P0** | Prevents client-side bypass. |
| FR-018 | Detect crisis/self-harm indicators across English, Hindi, Telugu, Tamil, and Hinglish, surface immediate crisis helpline resources, and avoid exposing raw self-harm method details. | **P0** | Fix Telugu regex defect; add regional helpline modal. |
| FR-019 | Detect bullying, harassment, hate speech, and sexually explicit or abusive content; warn/redact/block based on severity. | **P0** | Required for safe peer support. |
| FR-020 | Detect potentially dangerous medical advice (e.g., stopping prescribed meds, unsafe dosages, unverified cures) and display a clear non-medical warning disclaimer. | **P0** | AI must never diagnose or claim clinical safety. |
| FR-021 | Prevent the AI companion from diagnosing conditions, prescribing dosages, or declaring a user "safe" in distress scenarios. | **P0** | Enforced by system prompt + post-generation safety checks. |
| FR-022 | Record minimal anonymized safety event metadata (category, severity, timestamp, rule/model version — **not** unnecessary raw PII or full transcripts) for safety tuning and abuse monitoring. | **P1** | Subject to retention policy. |

### 1.5 Semantic Matching

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-023 | Match users based on topic category as a baseline fallback when embeddings are unavailable or user hasn't entered free text. | **P0** | Preserves existing topic-selection flow. |
| FR-024 | Accept an optional brief free-text concern description during onboarding and compute a semantic vector/classification (e.g., exam stress, loneliness, addiction relapse). | **P1** | Match peers via cosine similarity + topic/safety compatibility. |
| FR-025 | Keep matching scores transparent internally with a fallback queue so users aren't blocked forever waiting for an exact match. | **P1** | Offer AI Companion if wait exceeds threshold. |

### 1.6 Voice Support (Speech-to-Text)

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-026 | Provide graceful browser Web Speech API fallback where supported, with clear browser compatibility messaging. | **P0** | Already partially implemented. |
| FR-027 | Provide backend-proxied Whisper speech-to-text transcription for Hindi, Telugu, Tamil, Hinglish, and English audio clips (bounded size/duration). | **P1** | Do not persist raw audio after transcription completes. |
| FR-028 | Allow users to review and edit transcribed text before sending (never auto-send unreviewed voice transcriptions). | **P0** | Critical for safety and translation accuracy. |
| FR-029 | Provide optional Text-to-Speech ("Listen") playback for translated messages using browser `speechSynthesis` or managed TTS. | **P2** | Replaces current `setTimeout` mock. |

---

## 2. Non-Functional Requirements

| ID | Category | Requirement | Priority | Target / Acceptance Metric |
|---|---|---|---|---|
| NFR-001 | **Privacy** | Collect only minimal session data; never request names, emails, phones, photos, or contacts. Do not use user conversations for AI training without explicit informed consent. | **P0** | Zero PII fields in schema; honest privacy copy (no "100% untraceable" claims). |
| NFR-002 | **Security** | Keep all AI/STT API keys strictly server-side; validate all HTTP and Socket.IO inputs; enforce strict CORS, Helmet headers, rate limiting, and HTTPS/WSS in production. | **P0** | 0 secrets in client bundle; automated input validation on all events. |
| NFR-003 | **Security** | Apply encryption in transit (TLS 1.2+/WSS) and at rest for persisted metadata. | **P0** | Enforced by hosting & database platform. |
| NFR-004 | **Performance** | Socket.IO message relay latency (excluding external AI calls) under 150 ms p95; AI translation + safety pipeline target under 2.5 s p95 with graceful timeout/fallback. | **P0** | Honest UI progress indicators (no fabricated `<40ms` claims). |
| NFR-005 | **Reliability** | Deterministic rule-based safety checks must still execute if the Gemini API times out or fails (fail-safe degradation). | **P0** | No message delivered completely unscreened during AI outage. |
| NFR-006 | **Scalability** | Architecture must support horizontal scaling from 1 Node instance (MVP) to multiple instances via Redis Socket.IO adapter without rewriting business logic. | **P1** | Stateless REST handlers; abstract session/room store interface. |
| NFR-007 | **Availability** | Health/readiness endpoints (`/health`, `/ready`) and graceful shutdown (`SIGTERM`/`SIGINT`) for zero-downtime restarts. | **P1** | Proper container orchestration readiness. |
| NFR-008 | **Accessibility** | Meet WCAG 2.1 AA basics: keyboard navigation, ARIA labels on icon buttons/modals, focus traps, sufficient color contrast, and `prefers-reduced-motion` support for `WaveBackground`. | **P1** | Audit with keyboard & screen reader/axe checks. |
| NFR-009 | **Maintainability** | Modular backend (`routes/`, `controllers/`, `services/`, `sockets/`, `middleware/`), consistent package manager, ESLint, `.env.example`, and automated unit/integration tests for safety & socket flows. | **P0** | Single lockfile; clear module boundaries; CI-ready scripts. |
| NFR-010 | **Compliance / Ethics** | Clear disclaimers that SafeSpeak is peer support, not clinical diagnosis or emergency response; prominently accessible crisis helplines. | **P0** | Visible on landing, onboarding, chat, and SOS modal. |

---

## 3. Out of Scope for MVP

- Permanent user accounts, friend lists, or persistent social profiles.
- Public group forums or unmoderated broadcast channels.
- Video or live voice calling (WebRTC).
- Medical diagnosis, clinical triage, or prescription guidance.
- Automated emergency dispatch (SafeSpeak surfaces verified helplines for user-initiated contact).
