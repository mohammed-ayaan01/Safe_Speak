# SafeSpeak — Project Audit (`PROJECT_AUDIT.md`)

**Audit Date:** 2026-12-29  
**Phase:** Phase 0 — Project Discovery, Audit & Master Planning  
**Repository Root:** `d:/Projects/St.Peter's Hackathon/Safe_Speak/Safe_Speak`  
**Git HEAD:** `276e7a1` (`Minimal Changes`)

---

## 1. Executive Health Assessment

SafeSpeak is currently a **functional hackathon-stage prototype** built with React 18, Vite 5, Tailwind CSS 3, Express 5, and Socket.IO 4. It delivers a polished landing page, an interactive (simulated) multilingual preview, an onboarding modal, live topic-filtered 1:1 Socket.IO room matching, a browser-based Gemini REST utility, and a browser Web Speech API microphone hook.

**Overall readiness:** **Not production-ready.** While the UI flows are cohesive, core security, privacy, AI orchestration, persistence, safety enforcement, semantic matching, and Whisper speech-to-text capabilities are either **client-side only**, **in-memory only**, **simulated**, or **missing**.

---

## 2. Existing Folder Structure

```text
Safe_Speak/
├── .gitignore
├── .pnpm-store/                # Local pnpm store (should be ignored/excluded from git)
├── index.html
├── package.json
├── package-lock.json           # Duplicate lockfile (npm)
├── pnpm-lock.yaml              # Duplicate lockfile (pnpm)
├── pnpm-workspace.yaml         # Unresolved esbuild allowBuilds prompt
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
├── server/
│   └── index.js                # 33-line Express + Socket.IO server (in-memory Map)
└── src/
    ├── main.jsx
    ├── index.css
    ├── App.jsx                 # Root view switcher & Socket.IO lifecycle
    ├── components/
    │   ├── ChatRoom.jsx
    │   ├── CrisisHelplineBanner.jsx
    │   ├── Footer.jsx
    │   ├── GetStartedModal.jsx
    │   ├── HealthTopics.jsx
    │   ├── Hero.jsx
    │   ├── HowItWorks.jsx
    │   ├── KeyFeatures.jsx
    │   ├── LiveTranslationSimulator.jsx
    │   ├── Navbar.jsx
    │   ├── PeerSelection.jsx
    │   └── WaveBackground.jsx
    └── utils/
        ├── gemini.js           # Client-side Gemini REST fetch + keyword/mock fallback
        └── translations.js     # Static UI copy (en, hi, te, ta, hinglish, kn, bn)
```

---

## 3. Component & File Inventory

### 3.1 Frontend Pages & Components

| File | Role | Key Findings |
|---|---|---|
| `src/App.jsx` | Root state machine (`landing` → `select-peer` → `chat`) and Socket.IO client setup. | Uses `crypto.randomUUID()` for client-generated `sessionId`. Connects to `VITE_SOCKET_URL \|\| 'http://localhost:3001'`. Disconnects cleanly on unmount/leave. No routing library (view state only). |
| `src/components/Navbar.jsx` | Fixed top navigation & language selector. | Supports `en`, `hi`, `te`, `ta`, `hinglish`, `kn`, `bn` UI copy switching. Claims `"100% Anonymous"`. |
| `src/components/Hero.jsx` | Landing hero section & trust badges. | Uses `src/utils/translations.js`. Overstates capabilities (`"100% Anonymous"`, `"Whisper STT"`, `"Semantic Matching"`). |
| `src/components/LiveTranslationSimulator.jsx` | Interactive landing preview. | **Simulated only** (hardcoded 3 scenarios). Does not call Gemini. Displays fabricated latency metrics (`18ms latency`, `~24ms`, `sub-50ms latency`). |
| `src/components/HealthTopics.jsx` | 6 selectable health category cards. | Passes topic string to `GetStartedModal`. Clean UI. |
| `src/components/KeyFeatures.jsx` | Feature showcase grid. | Marketing copy describes target features (`Whisper`, `semantic embeddings`, `nothing stored on disk`, `Sub-50ms`) not yet implemented. |
| `src/components/HowItWorks.jsx` | 3-step onboarding explanation. | Clean UI; claims `<50ms latency` and semantic LLM matching. |
| `src/components/CrisisHelplineBanner.jsx` | 24/7 helpline directory (Tele-MANAS, KIRAN, Vandrevala, AASRA). | Static Indian crisis numbers (`tel:` links). Numbers should be periodically verified against official sources before production launch. |
| `src/components/Footer.jsx` | Footer with tech claims & disclaimer. | Includes helpful disclaimer that peer support is not medical diagnosis/treatment, alongside overstated `"100% Anonymity Pledge"` / `"Zero Log Storage"`. |
| `src/components/WaveBackground.jsx` | Canvas-based animated gradient background. | Runs `requestAnimationFrame` continuously with no `prefers-reduced-motion` guard. |
| `src/components/GetStartedModal.jsx` | 2-step onboarding modal (topic → language & alias). | **Dead code:** Step 3 (`step === 3 && matchedPeer`) is unreachable and references undefined `handleConfirmAndEnter` (line 269). Hardcoded pool of 8 static aliases (high collision risk). |
| `src/components/PeerSelection.jsx` | Live topic-filtered online peer list. | Functional Socket.IO `find-peers` / `peer-list` / `request-chat` UI. Exact-topic match only (no semantic matching). |
| `src/components/ChatRoom.jsx` | 1:1 peer chat + AI companion tabs, voice input, SOS modal. | **Bugs & gaps:** (1) `useEffect` on `[session, activeLang]` clears `peerMessages` when `activeLang` changes (lines 31–44). (2) Initial AI welcome message has hardcoded Hindi `translatedText` regardless of language (line 40). (3) Typing indicator hardcodes `"is typing in Telugu..."` (line 446). (4) Unused dead helper `getSimulatedPeerText` (lines 99–134). (5) `handlePlayVoice` is a 2.5s `setTimeout` stub (no TTS). (6) Voice input uses browser `SpeechRecognition`/`webkitSpeechRecognition`, not Whisper. (7) Safety check and translation run client-side. |

### 3.2 Backend Routes, Controllers & Socket.IO

| File | Role | Key Findings |
|---|---|---|
| `server/index.js` | Express 5 HTTP + Socket.IO 4 server (33 lines). | Single file, no route/controller/service separation. Only HTTP endpoint is `GET /health`. Socket.IO events: `register`, `find-peers`, `request-chat`, `chat-message`, `leave-chat`, `disconnect`. Stores all active users in an in-memory `Map()`. |

**Specific backend gaps:**
- `app.use(cors())` allows all origins on Express (unrestricted).
- Socket.IO CORS defaults to `http://localhost:5173` if `CLIENT_ORIGIN` is unset.
- No server-side authentication/session token issuance or verification.
- No input schema validation, length limits, or rate limiting on socket events.
- No server-side safety check or redaction (malicious clients can send raw unredacted messages directly over Socket.IO).
- No server-side translation or AI orchestration endpoints.
- `chat-message` does not broadcast to the sender or return an ack/message ID, and no typing events are emitted on the server.
- No graceful shutdown, structured logging, or error handling middleware.
- `httpServer.listen` logs hardcoded `'port 3001'` even when `process.env.PORT` differs.

### 3.3 Utilities & AI Integrations

| File | Role | Key Findings |
|---|---|---|
| `src/utils/gemini.js` | Direct browser `fetch()` to Gemini `gemini-2.5-flash:generateContent`. | **CRITICAL SECURITY ISSUE:** Reads `VITE_GEMINI_API_KEY` in client code, exposing the API key in the built JS bundle. **BUG:** Line 70 crisis keyword regex `/चनिपोవాలి/i` mixes Devanagari and Telugu characters instead of Telugu `/చనిపోవాలి/i`, causing the local Telugu self-harm trigger to fail! **Prompt-injection risk:** Raw user text is interpolated directly into prompt strings (`"${text}"`) without delimiters or input sanitization. **No retries, timeouts, or rate limits.** |
| `src/utils/translations.js` | Static i18n copy dictionary. | Clean dictionary covering 7 languages (`en`, `hi`, `te`, `ta`, `hinglish`, `kn`, `bn`). Only used by `Navbar` and `Hero` — other landing components remain English-only. |

### 3.4 Database Integration

- **None.** No MongoDB, Firebase, PostgreSQL, Redis, or any ORM/SDK is installed or configured.

### 3.5 Environment Variables

No `.env` or `.env.example` exists in the repository. Variables referenced in code:

| Variable | Side | Purpose | Risk |
|---|---|---|---|
| `VITE_GEMINI_API_KEY` | Client (`src/utils/gemini.js`) | Gemini REST API key | **CRITICAL:** Exposes key to every browser visitor. Must move to server-side `GEMINI_API_KEY`. |
| `VITE_SOCKET_URL` | Client (`src/App.jsx`) | Socket.IO server URL | Low (defaults to `http://localhost:3001`). |
| `CLIENT_ORIGIN` | Server (`server/index.js`) | Allowed Socket.IO CORS origin | Medium (Express `app.use(cors())` ignores it). |
| `PORT` | Server (`server/index.js`) | HTTP/Socket.IO port | Low (defaults to `3001`). |

---

## 4. Feature Implementation Status

| Feature | Status | Evidence & Notes |
|---|---|---|
| Anonymous alias & session entry | **Partially implemented** | Client picks from 8 static aliases and generates a random UUID, but no server-verified session token, expiration, or collision prevention exists. |
| Real-time 1:1 peer chat (Socket.IO) | **Partially implemented** | Basic in-memory `Map` matching and message relay work for a single Node process, but lacks auth, validation, rate limiting, persistence, acks, and typing events. |
| Chat room management | **Partially implemented** | Creates `room:${socket.id}:${peerId}` and emits `peer-left` on leave/disconnect. No reconnection recovery, multi-room support, or expiration timer. |
| Multilingual UI copy | **Partially implemented** | `translations.js` covers 7 languages, but only `Navbar` and `Hero` consume it. |
| Automatic language detection | **Not implemented** | User manually selects language. Gemini translation prompt assumes input may be multilingual but does not detect/return source language. |
| Meaning-preserving translation | **Partially implemented** | Client-side Gemini REST call exists with mock fallbacks, but leaks API key and lacks tone/context verification, caching, and server-side orchestration. |
| Crisis & self-harm detection | **Partially implemented** | Client-side keyword regex + Gemini check with SOS modal. **Broken Telugu regex**, easily bypassed via direct socket emit, and no human escalation/logging workflow. |
| Bullying & harassment detection | **Not implemented** | Claimed in marketing copy, not present in `gemini.js` or `server/index.js`. |
| Dangerous health advice detection | **Not implemented** | Only a prompt instruction in AI companion prevents Gemini from giving dosage/diagnosis; no classifier inspects peer-to-peer messages. |
| Semantic peer matching | **Not implemented** | Only exact string equality (`candidate.topic === user.topic`) in `server/index.js`. |
| AI health companion tab | **Partially implemented** | Client-side Gemini call with local fallback; no server proxy, strict safety gating, or conversation guardrails. |
| Voice input (Speech-to-Text) | **Partially implemented** | Uses browser `SpeechRecognition` / `webkitSpeechRecognition` (not Whisper; unsupported in Firefox/some mobile browsers). |
| Whisper STT integration | **Not implemented** | No audio upload endpoint, Whisper API/worker, or dependency exists. |
| Text-to-Speech ("Listen" button) | **Not implemented** | `handlePlayVoice` is a 2.5s `setTimeout` mock. |
| Database persistence | **Not implemented** | No database driver, schema, or connection code exists. |
| Rate limiting & abuse prevention | **Not implemented** | No throttling, IP/session limits, reporting, or blocking exists. |
| Automated testing & linting | **Not implemented** | No test runner, ESLint, or CI configuration exists. |

---

## 5. Broken, Incomplete & Duplicate Findings

### Critical / High Defects
1. **Exposed API Key Pattern:** `VITE_GEMINI_API_KEY` in `src/utils/gemini.js` would be embedded in public client JS bundles.
2. **Broken Telugu Crisis Regex:** `src/utils/gemini.js` line 70 uses `/चनिपोవాలి/i` instead of `/చనిపోవాలి/i`.
3. **Client-Side-Only Safety Enforcement:** Peer messages can bypass `checkMessageSafety` completely if sent directly via Socket.IO.
4. **Wide-Open Express CORS & Missing Validation:** `server/index.js` uses `app.use(cors())` and performs no payload validation, max-length checks, or rate limiting.

### Medium Defects
5. **Unreachable Dead Code & Undefined Handler:** `GetStartedModal.jsx` Step 3 (`matchedPeer`, `handleConfirmAndEnter`).
6. **Peer Message Wipe Bug:** `ChatRoom.jsx` `useEffect` clears `peerMessages` whenever `activeLang` changes.
7. **Hardcoded Language Strings:** AI companion welcome message hardcodes Hindi translation; typing indicator hardcodes `"Telugu"`.
8. **Misleading Privacy & Latency Claims:** UI claims `"100% Anonymous"`, `"Zero Log Storage"`, `"Completely untraceable"`, `"<40ms"` / `"18ms latency"`, `"Whisper STT"`, and `"End-to-End Ephemeral"` — inaccurate for the current prototype and incompatible with realistic security guarantees.

### Code Hygiene / Dependency Issues
9. **Duplicate Lockfiles:** Both `package-lock.json` and `pnpm-lock.yaml` are committed. Pick one package manager (recommend `npm` or `pnpm` consistently) and remove the other in Phase 1.
10. **Committed/Local Store Directory:** `.pnpm-store/` is present in project root and missing from `.gitignore`.
11. **Unresolved `pnpm-workspace.yaml`:** Contains placeholder `allowBuilds: esbuild: set this to true or false`.
12. **Dead Helper:** `getSimulatedPeerText` in `ChatRoom.jsx` is unused.
13. **Dependency Note:** `concurrently` is listed in `dependencies` instead of `devDependencies`. `express` is v5 (`^5.2.1`) — confirm middleware compatibility when adding packages in Phase 1.

---

## 6. Assumptions & Unresolved Decisions

- **Assumption:** Deployment will run Node.js (Express + Socket.IO) as a persistent server (not purely serverless functions, which break stateful Socket.IO connections without an external pub/sub adapter).
- **Assumption:** Primary initial audience is India, justifying Indian crisis helplines (Tele-MANAS, KIRAN, Vandrevala, AASRA) and Indic languages (Hindi, Telugu, Tamil, Hinglish, English).
- **Unresolved Decision:** Database choice (MongoDB Atlas vs. Firebase Firestore — see `TECH_STACK_DECISIONS.md`).
- **Unresolved Decision:** Package manager standardization (`npm` vs. `pnpm`).
- **Unresolved Decision:** Whisper hosting strategy (OpenAI Whisper API vs. Groq Whisper vs. self-hosted `faster-whisper`).
- **Unresolved Decision:** Whether `kannada` (`kn`) and `bengali` (`bn`) remain in MVP scope alongside the 5 core required languages (`hi`, `te`, `ta`, `hinglish`, `en`).
