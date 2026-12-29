# SafeSpeak — Multilingual AI & Voice (`MULTILINGUAL_AND_VOICE.md`)

**Phase:** Phase 3 — Multilingual AI and Voice  
**Status:** Implemented with automated mock tests; live Gemini and Whisper verification pending `.env` API credentials.

---

## 1. Supported Languages

### P0 Languages (Implemented)
1. **English** (`en-IN` / `en`)
2. **Hindi** (`hi-IN` / `hi`, Devanagari script)
3. **Telugu** (`te-IN` / `te`, Telugu script)
4. **Tamil** (`ta-IN` / `ta`, Tamil script)
5. **Hinglish** (Romanized Hindi code-switched with English — treated as a distinct language preference, **not** converted to Devanagari Hindi)

### P1 Languages (Not Yet Fully Supported)
- **Kannada** and **Bengali** remain P1 and are not claimed as fully supported in Phase 3.

---

## 2. Translation Architecture

Implemented in `server/services/translationService.js` and integrated into:
- `POST /api/v1/ai/translate`
- Socket.IO `chat-message` handler (`server/sockets/index.js`)

**Flow:**
1. Authenticate session and validate payload (`zod`, max 1,000 characters).
2. Run existing **Tier 1 deterministic server-side safety screening** first.
3. Determine source language (manual override wins; otherwise heuristic script/Hinglish detection + Gemini detection).
4. **Skip unnecessary translation** when sender and recipient share the same language and script heuristic matches (`skipped_same_language`).
5. Call server-side Gemini with strict meaning-preserving instructions (preserve names, numbers, dates, medical terms, emotional tone, uncertainty, and crisis meaning; treat `<user_message>` strictly as data; never add medical advice).
6. Validate structured JSON output with `zod`.
7. **Timeout & bounded retry:** 8 s timeout, **at most 1 retry** on transient errors (`429`, `5xx`, timeout, network reset).
8. Short-TTL bounded in-memory cache (`60 s`, max `200` entries) to avoid duplicate calls for identical messages; never persisted or logged.
9. Deliver **both** `originalText` and `translatedText` (or `null` on failure/unavailability with honest `translationStatus`) ephemerally over Socket.IO. Recipients can toggle between original and translated views.

---

## 3. Speech-to-Text (Configurable Whisper-Compatible API)

Implemented in `server/services/sttService.js` and exposed at `POST /api/v1/audio/transcribe`.

- **No hardcoded provider URL.** Configure via `.env`:
  - `WHISPER_PROVIDER`: `disabled` | `openai` | `groq` | `custom`
  - `WHISPER_API_URL`: Provider transcription endpoint URL
  - `WHISPER_API_KEY`: Server-side secret (**never** prefix with `VITE_`)
  - `WHISPER_MODEL`: Default `whisper-1`
  - `WHISPER_TIMEOUT_MS`: Default `15000`
  - `MAX_AUDIO_BYTES`: Default `5242880` (5 MB)
  - `MAX_AUDIO_SECONDS`: Default `60`
- **Validation & Security:** Requires authenticated session, rate-limited (`10 req/min`), validates MIME type (`webm`, `ogg`, `mp3`, `wav`, `m4a`, `mp4`, `flac`), size, and duration.
- **Privacy:** Processed strictly in memory via Node `FormData`/`Blob`. Raw audio and transcripts are **never** written to disk, stored in MongoDB, or logged.
- **Explicit User Review:** Transcription returns to the chat input box; the user must explicitly review and click Send (passing through normal validation and Tier 1 safety checks).

> **Privacy Note on External STT:** When `WHISPER_PROVIDER` is enabled, recorded audio clips are transmitted over HTTPS to your configured third-party Whisper provider. Review that provider's data retention and no-training terms before enabling for real users, and inform users before recording.

---

## 4. Text-to-Speech (Browser Web Speech API)

Implemented in `src/components/ChatRoom.jsx` using `window.speechSynthesis`.

- User-initiated Play/Stop button per peer message (never auto-plays).
- Selects best available browser voice for English, Hindi, Telugu, Tamil (`en-IN`, `hi-IN`, `te-IN`, `ta-IN`).
- Hinglish uses the best available browser voice (`en-IN`); perfect code-switched pronunciation is not guaranteed.
- Cancels previous speech before starting a new message (no overlapping playback) and stops cleanly on leave/unmount.
- Displays a non-blocking notice if the browser lacks Web Speech support or a dedicated regional voice.

---

## 5. Cost & Rate-Limit Considerations

- Exact vendor pricing is **not hardcoded** here — verify current Gemini API and Whisper provider pricing before production budgeting.
- Built-in safeguards: same-language translation skip, 1,000-char message cap, short-TTL in-memory dedup cache, 8 s AI timeout, max 1 transient retry, `30 req/min` AI limiter, and `10 req/min` audio limiter.

---

## 6. Known Limitations

- Live Gemini translation and live Whisper transcription require `.env` credentials (`GEMINI_API_KEY`, `WHISPER_PROVIDER`, `WHISPER_API_URL`, `WHISPER_API_KEY`) and have not yet been verified against live external providers.
- Browser `MediaRecorder` formats vary across Safari/iOS, Firefox, and Chrome; unsupported browsers receive a clear fallback message to type instead.
- Regional TTS voice availability depends entirely on the user's OS/browser.
