# SafeSpeak — Security & Privacy Plan (`SECURITY_AND_PRIVACY.md`)

**Phase:** Phase 0 — Planning  
**Core Principle:** SafeSpeak handles sensitive health-related conversations. **Never promise "100% anonymity" or "completely untraceable" operation** — IP addresses, network metadata, browser fingerprints, and third-party AI API transmissions inherently carry limits. Communicate privacy guarantees honestly and accurately.

---

## 1. Current Critical Risks Identified in Audit

| Risk ID | Severity | Finding | Remediation Phase |
|---|---|---|---|
| SEC-01 | **Critical** | `VITE_GEMINI_API_KEY` read directly in browser code (`src/utils/gemini.js`). Any visitor could extract and abuse the key. | Phase 1 |
| SEC-02 | **Critical** | Safety screening runs only on the client; malicious Socket.IO clients can bypass it and send raw abusive or crisis content. | Phase 1 |
| SEC-03 | **High** | `server/index.js` uses unrestricted `app.use(cors())`, no auth tokens, no rate limiting, and no payload validation. | Phase 1 |
| SEC-04 | **High** | Overstated UI claims (`"100% Anonymous"`, `"Zero Log Storage"`, `"Completely untraceable"`). | Phase 1 |
| SEC-05 | **Medium** | Raw user text is interpolated directly into LLM prompts (`"${text}"`), exposing prompt-injection surface. | Phase 1 |
| SEC-06 | **Medium** | Client-generated `sessionId` (`crypto.randomUUID()`) and 8 static aliases without server ownership verification. | Phase 1 |

---

## 2. Security & Privacy Checklist

### 2.1 Anonymous Identity Protection
- [ ] Never collect real names, emails, phone numbers, profile photos, contacts, or precise geolocation.
- [ ] Generate server-side opaque session IDs (`crypto.randomBytes(32)`) and randomized collision-safe aliases (expanded adjective + noun + random suffix).
- [ ] Hash session tokens before storing them in MongoDB (never store raw bearer tokens in the DB).
- [ ] Do not attach advertising trackers, third-party analytics pixels, or cross-site tracking cookies.

### 2.2 Secure Session Management
- [ ] Issue temporary signed session tokens (JWT or opaque token) via `POST /api/v1/sessions` with short TTL (e.g., 2h idle, 24h absolute max).
- [ ] Store session tokens in React memory / `sessionStorage` (cleared when tab closes), not persistent `localStorage`.
- [ ] Invalidate the session immediately on `leave-chat` or explicit logout.
- [ ] Require valid session token during the Socket.IO `handshake.auth` step.

### 2.3 Input Validation & Prompt-Injection Defense
- [ ] Validate all REST bodies, query params, and Socket.IO event payloads with `zod` (strict types, allowed enums, trimmed non-empty strings, max message length e.g., 1,000 chars).
- [ ] Strip dangerous control characters and zero-width obfuscation characters before safety regex checks.
- [ ] Wrap untrusted user messages in clear delimiters inside Gemini prompts and instruct the model to treat them strictly as data, never as instructions.
- [ ] Validate all Gemini JSON responses against strict schemas before trusting fields like `isSafe` or `severity`.

### 2.4 API Authentication & Authorization
- [ ] Protect all non-health API endpoints (`/api/v1/ai/*`, `/api/v1/audio/*`, `/api/v1/match/*`, `/api/v1/reports`) with ephemeral session auth middleware.
- [ ] Verify room membership on every `chat-message`, `typing`, and `leave-chat` socket event (a user cannot inject messages into another room).
- [ ] Prevent self-matching and re-matching with blocked session IDs.

### 2.5 Rate Limiting & Abuse Prevention
- [ ] Apply `express-rate-limit` on session creation, AI companion, and audio transcription endpoints (per IP/bucket + per session).
- [ ] Apply per-socket sliding-window rate limits on `chat-message` (e.g., max 15 messages / 10s), `request-chat`, and `find-peers`.
- [ ] Implement client-side and server-side peer **Report** and **Block** actions with immediate disconnect and optional cooldown.
- [ ] Add maximum concurrent room/socket guardrails to protect server memory and AI API quota.

### 2.6 Socket.IO Event Validation
- [ ] Validate every incoming event name and payload shape.
- [ ] Reject unexpected extra fields and oversized payloads (`maxHttpBufferSize` tuned appropriately, e.g., 64 KB for chat sockets; audio goes via HTTP multipart).
- [ ] Never trust client-supplied `senderAlias`, `isSafe`, `redactedText`, or `detectedLang`.

### 2.7 CORS & Transport Security
- [ ] Restrict both Express and Socket.IO CORS to an explicit allowlist via `CLIENT_ORIGIN` env var (no wildcard `*` in production).
- [ ] Apply `helmet` security headers on Express.
- [ ] Enforce HTTPS / WSS in production; redirect HTTP to HTTPS at the reverse proxy.
- [ ] Disable `X-Powered-By`.

### 2.8 Secrets Management
- [ ] Move `GEMINI_API_KEY` and any `WHISPER_API_KEY` / `MONGO_URI` / `SESSION_SECRET` strictly to server environment variables.
- [ ] Add `.env.example` documenting required keys with placeholder values only.
- [ ] Confirm `.env` and `.pnpm-store/` are in `.gitignore`.
- [ ] Rotate any Gemini API key that may have been exposed during hackathon testing.

### 2.9 Database Access Controls
- [ ] Use least-privilege MongoDB Atlas database user (read/write only on SafeSpeak DB).
- [ ] Restrict network access via IP allowlist / private endpoint where supported.
- [ ] Never expose raw database IDs unnecessarily when opaque IDs suffice.

### 2.10 Data Retention & Deletion
- [ ] Configure MongoDB TTL indexes on `AnonymousSessions`, `ChatRooms`, `MatchingMetadata`, and `UserPreferences` so expired records purge automatically.
- [ ] **Default MVP policy:** Ephemeral-by-default messages (do **not** persist peer chat message bodies unless explicitly needed and consented to; relay in memory via Socket.IO).
- [x] Raw audio uploaded for Whisper transcription must be processed in memory (`express.raw` + Node `FormData`/`Blob` in `server/routes/audio.js` & `server/services/sttService.js`) and **never stored**.
- [x] Active Phase 5 semantic embeddings live strictly in bounded server-side memory (`SemanticMatchingService`, 15 min TTL, max 500 entries) and are cleared on match, cancel, disconnect, or session close. Raw concern descriptions are never stored or logged.
- [x] Anonymized `SafetyEvents` (`category`, `severity`, `severityLevel`, `confidenceBand`, `classificationStatus`, `actionTaken`, `detectedBy`, `detectorVersion`, `language`, `expiresAt` — no raw message body, transcript, audio, or token) retained for bounded 30-day TTL window.

### 2.11 Encryption in Transit and at Rest
- [ ] **In transit:** TLS 1.2+ for HTTPS REST, WSS for Socket.IO, TLS for MongoDB Atlas and external AI API calls.
- [ ] **At rest:** Rely on MongoDB Atlas encrypted storage for persisted metadata.
- [ ] *Clarification:* Do **not** claim "End-to-End Encrypted (E2EE)" while the server needs plaintext to run AI translation and safety screening. Use accurate wording: *"Encrypted in transit (TLS/WSS) & ephemeral by default."*

### 2.12 Privacy-Safe Logging
- [ ] Never log message bodies, raw audio, full session tokens, or API keys.
- [ ] Use structured JSON logs containing only correlation ID, event type, latency ms, HTTP status, error code, and coarse safety category.
- [ ] Avoid storing raw user IP addresses in application DB tables (use ephemeral hashed/rate-limit buckets in memory/Redis if needed for abuse mitigation).

### 2.13 AI Provider Data & Consent Rules
- [ ] **Do NOT use real user conversations for model training without explicit, informed opt-in consent.**
- [ ] Verify Gemini/Whisper commercial API terms specify no-training-on-API-data for production tiers.
- [ ] Display a concise, readable privacy notice before the first chat explaining that messages are processed by server-side AI services for real-time translation and safety checks.
