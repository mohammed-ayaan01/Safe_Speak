# SafeSpeak — System Architecture (`SYSTEM_ARCHITECTURE.md`)

**Phase:** Phase 0 — Planning  
**Legend:** Diagrams distinguish **[Existing]** components from **[Proposed]** components.

---

## 1. High-Level Architecture

SafeSpeak transitions from a **browser-to-Gemini prototype** into a **backend-orchestrated, security-enforced real-time platform** where clients never hold API keys and every message passes through server-side validation and safety screening before delivery.

```mermaid
flowchart LR
    subgraph Client["React 18 + Vite Frontend"]
        UI["UI Views & Components [Existing]"]
        SocketClient["Socket.IO Client [Existing]"]
        WebSpeech["Browser Web Speech Fallback [Existing]"]
        MediaRec["Audio Recorder (Whisper) [Proposed]"]
    end

    subgraph Backend["Node.js + Express 5 + Socket.IO 4 Server"]
        API["REST API Gateway [Proposed]"]
        WS["Socket.IO Server [Existing / Hardened]"]
        AuthMW["Session Auth & Rate Limit MW [Proposed]"]
        AIOrch["AI Orchestration Layer [Proposed]"]
        Safety["Hybrid Safety Engine [Proposed]"]
        Translate["Translation & LangDetect Service [Proposed]"]
        Match["Semantic Matching Engine [Proposed]"]
        STT["Speech-to-Text Service [Proposed]"]
    end

    subgraph Data["Persistence & Ephemeral State"]
        DB["MongoDB Atlas (Mongoose) [Proposed]"]
        Mem["In-Memory / Redis Adapter [Proposed]"]
    end

    subgraph External["External AI Providers"]
        Gemini["Gemini API (Server-Side Only)"]
        Whisper["Whisper STT Provider (API or Self-Hosted)"]
    end

    UI -->|HTTPS REST| API
    SocketClient <-->|WSS| WS
    WebSpeech --> UI
    MediaRec -->|Multipart Audio| API

    API --> AuthMW
    WS --> AuthMW
    AuthMW --> AIOrch
    AuthMW --> Match
    AuthMW --> STT

    AIOrch --> Safety
    AIOrch --> Translate
    Safety --> Gemini
    Translate --> Gemini
    Match --> Gemini
    STT --> Whisper

    AuthMW --> DB
    WS --> Mem
    Match --> DB
    Safety --> DB
```

---

## 2. Responsibility Breakdown

| Component | Status | Core Responsibilities |
|---|---|---|
| **React Frontend** | Existing (needs refactor) | Render landing, onboarding, peer selection, and chat UI; hold temporary session token in memory/sessionStorage; manage Socket.IO client; capture optional audio clips; render crisis SOS overlays and original/translated message pairs. **Must NOT hold Gemini/Whisper keys or execute authoritative safety checks.** |
| **Express Backend** | Existing (`GET /health` only) → Expand | Expose `/api/v1/sessions`, `/api/v1/match`, `/api/v1/ai/companion`, `/api/v1/audio/transcribe`, `/api/v1/reports`, `/health`, `/ready`. Enforce Helmet, strict CORS, payload size limits, rate limiting, and schema validation. |
| **Socket.IO Server** | Existing (33-line prototype) → Modularize | Authenticate connections via session token handshake; manage `register`, `find-peers`, `request-chat`, `chat-message`, `typing`, `leave-chat`, `report-peer`, `disconnect`; emit acknowledgments and route every message through the safety + translation pipeline. |
| **Database (MongoDB Atlas)** | Proposed | Store ephemeral `AnonymousSessions` (with TTL), `ChatRooms`, optional opt-in/TTL-bound `Messages` (or metadata-only mode), `SafetyEvents`, `UserPreferences`, and `MatchingMetadata`. |
| **AI Orchestration Layer** | Proposed | Single server-side gateway wrapping Gemini API calls with timeouts, retries, structured JSON schema validation, prompt-injection fencing, circuit-breaking fallbacks, token usage tracking, and zero-PII logging. |
| **Translation Service** | Proposed | Auto-detect language (incl. Hinglish/code-mixed Indic text), translate between sender and receiver languages while preserving emotional tone, and fall back gracefully on API failure. |
| **Safety Detection Engine** | Proposed | Two-tier pipeline: (1) fast deterministic multilingual regex/lexicon screen (English, Hindi, Telugu, Tamil, Hinglish) and (2) AI classification for crisis/self-harm, bullying/harassment, and dangerous medical advice. |
| **Semantic Matching Engine** | Proposed | Combine topic filter with optional Gemini text embeddings (`gemini-embedding-001` or `text-embedding-004` — verify current model ID) + cosine similarity to pair peers discussing similar concerns, with fallback to topic matching. |
| **Speech-to-Text Service** | Proposed | Validate uploaded audio (MIME type, size ≤ 5 MB, duration ≤ 60 s), forward to Whisper provider in memory, return transcript for user review, and discard audio buffer immediately. |

---

## 3. Component Architecture (Proposed Backend Layout)

```mermaid
flowchart TD
    Entry["server/index.js (Bootstrap & Graceful Shutdown)"]
    Config["server/config/env.js, cors.js, db.js"]
    MW["server/middleware/auth.js, rateLimit.js, validate.js, errorHandler.js"]
    Routes["server/routes/sessions.js, audio.js, ai.js, reports.js, health.js"]
    Sockets["server/sockets/index.js, chatHandler.js, matchHandler.js"]
    Services["server/services/"]
    S1["aiOrchestrator.js"]
    S2["safetyEngine.js + safetyRules.js"]
    S3["translationService.js"]
    S4["matchingService.js"]
    S5["sttService.js"]
    Models["server/models/ (Mongoose Schemas w/ TTL)"]

    Entry --> Config
    Entry --> MW
    Entry --> Routes
    Entry --> Sockets
    Routes --> Services
    Sockets --> Services
    Services --> S1
    Services --> S2
    Services --> S3
    Services --> S4
    Services --> S5
    S2 --> S1
    S3 --> S1
    S4 --> S1
    Routes --> Models
    Sockets --> Models
    S2 --> Models
```

---

## 4. Message Processing Flow

```mermaid
sequenceDiagram
    actor Sender
    participant FE_S as Sender Frontend
    participant WS as Socket.IO Server
    participant Safety as Safety Engine (Rules + AI)
    participant Trans as Translation Service
    participant DB as MongoDB (Optional/TTL)
    participant FE_R as Receiver Frontend
    actor Receiver

    Sender->>FE_S: Type or confirm voice transcript
    FE_S->>WS: emit("chat-message", { roomId, clientMsgId, text })
    WS->>WS: Verify session token, room membership, rate limit, length
    WS->>Safety: screenMessage(text, sourceLang)
    Safety-->>WS: { action, severity, categories, redactedText, detectedLang }

    alt High-Risk Crisis / Self-Harm
        WS-->>FE_S: emit("safety-alert", { severity: "high", helplines })
        WS->>DB: Log anonymized SafetyEvent (no raw PII)
        Note over WS,FE_R: Redact method details; warn or hold per policy
    else Bullying / Harassment
        WS-->>FE_S: emit("safety-alert", { severity, action: "warn" | "block" })
        WS->>DB: Log anonymized SafetyEvent
    end

    alt Message Allowed (or Redacted)
        WS->>Trans: translate(safeText, detectedLang, peerLang)
        Trans-->>WS: { translatedText, targetLang, degraded }
        WS-->>FE_S: ack({ ok: true, msgId, status })
        WS-->>FE_R: emit("chat-message", { msgId, originalText: safeText, translatedText, medicalWarning })
        FE_R->>Receiver: Render translated message + optional original + warning badge
    else Message Blocked
        WS-->>FE_S: ack({ ok: false, reason: "policy_violation" })
    end
```

---

## 5. AI Safety Processing Flow

```mermaid
flowchart TD
    In["Incoming Message / AI Prompt"] --> Norm["Normalize Text (Unicode NFC, whitespace, zero-width strip)"]
    Norm --> Rules["Tier 1: Deterministic Multilingual Rule Engine"]
    Rules --> CrisisHit{"Crisis / Abuse Rule Hit?"}
    CrisisHit -->|Yes - High Confidence| HighFlag["Immediate Crisis/Redaction Flag"]
    CrisisHit -->|No / Ambiguous| AICheck["Tier 2: Gemini Structured Safety Classifier"]
    HighFlag --> AICheck
    AICheck -->|Timeout / Error| FailSafe["Fail-Safe: Keep Tier 1 Result + Safe Warning"]
    AICheck -->|OK| Combine["Combine Tier 1 + Tier 2 (Conservative Max Severity)"]
    FailSafe --> Combine

    Combine --> Cat{"Highest Risk Category"}
    Cat -->|Self-Harm / Crisis| ActCrisis["Redact method details, show SOS helplines to sender, pause auto-reply, log SafetyEvent"]
    Cat -->|Bullying / Harassment| ActHarass["Block severe abuse / warn mild hostility, offer report/leave to peer, log SafetyEvent"]
    Cat -->|Dangerous Medical Advice| ActMed["Deliver with non-medical warning banner, log SafetyEvent"]
    Cat -->|Ordinary Emotional Support| ActSafe["Allow delivery + proceed to translation"]
```

---

## 6. Semantic Matching Flow

```mermaid
flowchart TD
    Start["User Picks Topic + Optional Short Concern Text"] --> HasText{"Concern Text Provided?"}
    HasText -->|No| TopicOnly["Match Queue: Exact Topic Filter"]
    HasText -->|Yes| Embed["Sanitize Text -> Safety Check -> Generate Embedding Vector"]
    Embed -->|API Error / Timeout| TopicOnly
    Embed -->|Success| Store["Store Temporary MatchingMetadata Vector (TTL)"]
    Store --> Query["Find Waiting Peers (exclude blocked/self, same or compatible topic)"]
    Query --> Score["Compute Cosine Similarity + Language Bridge Availability"]
    Score --> Found{"Match Score >= Threshold?"}
    Found -->|Yes| Pair["Create ChatRoom + Emit chat-started to Both Peers"]
    Found -->|No| Wait["Add to Waiting Queue + Suggest AI Companion Fallback"]
    TopicOnly --> Found
```

---

## 7. Existing vs. Proposed Summary

| Area | Existing | Proposed |
|---|---|---|
| Gemini calls | Direct from browser (`VITE_GEMINI_API_KEY`) | Server-side `aiOrchestrator.js` only |
| Safety checks | Client-side regex (broken Telugu) + Gemini | Server-side 3-layer engine: Layer 1 `safetyRules.js` + Layer 2 `safetyClassifier.js` + Layer 3 `safetyDecisionEngine.js` *(Phase 4 implemented; live Gemini pending `.env`)* |
| Matching | In-memory exact `topic` equality | Exact topic baseline + optional in-memory semantic embeddings (`embeddingService.js` + `semanticMatchingService.js`, Phase 5 implemented; live Gemini pending `.env`) |
| Voice STT | Browser Web Speech API only | Backend Whisper proxy + browser fallback *(Phase 3 backend proxy & MediaRecorder implemented; see `MULTILINGUAL_AND_VOICE.md`)* |
| Persistence | None (in-memory `Map`) | MongoDB Atlas with TTL indexes (Redis adapter later) |
| Auth & Abuse | None | Server-signed ephemeral JWT/opaque token + rate limits + report/block |
