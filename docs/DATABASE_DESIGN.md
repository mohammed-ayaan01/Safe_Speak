# SafeSpeak — Database Design (`DATABASE_DESIGN.md`)

**Phase:** Phase 1 Implemented (Mongoose Models with TTL; MongoDB Atlas URI configured via `.env`)  
**Proposed Engine:** MongoDB Atlas (Mongoose) with native TTL indexes for automatic expiration.

---

## 1. Data Minimization Principles

| Classification | Examples | Policy |
|---|---|---|
| **Stored (Short-Lived / TTL)** | Hashed session token, anonymous alias, topic, language preference, room status, optional semantic vector | Auto-deleted automatically by MongoDB TTL indexes after session expiry. |
| **Stored (Minimal Anonymized Audit)** | Safety event category, severity, action taken, rule/model version, coarse language code, timestamp | Retained for bounded window (e.g., 30 days) for safety tuning & abuse prevention; **no PII or raw message body by default**. |
| **Temporary (In-Memory Only)** | Active Socket.IO presence, typing indicators, raw audio buffers for Whisper, live peer chat message relay | **Never persisted to disk** in default ephemeral MVP mode. |
| **Never Collected** | Real name, email, phone number, profile photo, contacts, government ID, precise GPS, device advertising ID, raw IP in app collections | Prohibited by schema and policy. |

---

## 2. Proposed Collections & Schemas

### 2.1 `AnonymousSessions` (TTL: 24h max / 2h idle sliding)
Tracks temporary server-issued sessions without any personal identity.

| Field | Type | Required | Purpose |
|---|---|---|---|
| `_id` | `ObjectId` | Yes | Internal identifier. |
| `tokenHash` | `String` (SHA-256) | Yes (unique) | Hashed opaque bearer token (raw token never stored). |
| `alias` | `String` | Yes | Ephemeral display alias (e.g., `Calm Cedar #4821`). |
| `avatarEmoji` | `String` | No | Simple emoji marker (`🌱`, `🌊`, etc.). |
| `status` | `Enum` | Yes | `active` \| `waiting` \| `in_room` \| `closed` \| `expired`. |
| `currentRoomId` | `ObjectId \| null` | No | Active room reference (null when not chatting). |
| `blockedSessionIds` | `[ObjectId]` | No | Session-scoped block list to prevent rematching. |
| `createdAt` | `Date` | Yes | Session creation time. |
| `lastActiveAt` | `Date` | Yes | Updated on heartbeat/activity. |
| `expiresAt` | `Date` (TTL index `expireAfterSeconds: 0`) | Yes | Automatic purge timestamp. |

### 2.2 `UserPreferences` (TTL: matches session `expiresAt`)
Stores ephemeral session preferences (kept separate so preference reads/writes stay lightweight).

| Field | Type | Required | Purpose |
|---|---|---|---|
| `_id` | `ObjectId` | Yes | Internal identifier. |
| `sessionId` | `ObjectId` (unique ref `AnonymousSessions`) | Yes | Owning session. |
| `preferredLanguage` | `Enum` | Yes | `en` \| `hi` \| `te` \| `ta` \| `hinglish` \| `kn` \| `bn`. |
| `selectedTopic` | `String` | Yes | Health support category slug. |
| `showOriginalText` | `Boolean` | Yes | Default `true` (show source + translation). |
| `voiceConsentAccepted` | `Boolean` | Yes | Explicit opt-in before sending audio to Whisper. |
| `expiresAt` | `Date` (TTL index `expireAfterSeconds: 0`) | Yes | Automatic purge timestamp. |

### 2.3 `ChatRooms` (TTL: 24h after close)
Tracks lifecycle metadata for 1:1 peer rooms.

| Field | Type | Required | Purpose |
|---|---|---|---|
| `_id` | `ObjectId` | Yes | Room ID. |
| `roomCode` | `String` (unique) | Yes | Opaque room identifier sent over Socket.IO. |
| `participantSessionIds` | `[ObjectId]` (len 2) | Yes | Matched anonymous session IDs. |
| `topic` | `String` | Yes | Topic used to form the match. |
| `matchType` | `Enum` | Yes | `topic_exact` \| `semantic_vector`. |
| `matchScore` | `Number \| null` | No | Cosine similarity score (0.0–1.0) if semantically matched. |
| `status` | `Enum` | Yes | `active` \| `ended` \| `terminated_safety`. |
| `endedReason` | `String \| null` | No | `user_left` \| `disconnect_timeout` \| `reported` \| `expired`. |
| `createdAt` | `Date` | Yes | Creation timestamp. |
| `endedAt` | `Date \| null` | No | Closure timestamp. |
| `expiresAt` | `Date` (TTL index `expireAfterSeconds: 0`) | Yes | Auto-delete closed room metadata. |

### 2.4 `Messages` *(Optional / Future — Not Persisted by Default in Ephemeral MVP)*
> **Privacy Recommendation:** Keep peer messages **ephemeral in transit** (Socket.IO relay only) for MVP. Define this schema now only in case optional short-TTL message replay/history is explicitly approved later.

| Field | Type | Required | Purpose |
|---|---|---|---|
| `_id` | `ObjectId` | Yes | Message ID. |
| `roomId` | `ObjectId` (ref `ChatRooms`) | Yes | Owning room. |
| `senderSessionId` | `ObjectId` | Yes | Sender session ref. |
| `sourceLanguage` | `String` | Yes | Detected/declared language code. |
| `contentStatus` | `Enum` | Yes | `clean` \| `redacted` \| `blocked`. |
| `bodyEncrypted` | `String` | No | Application-encrypted text (only if history feature is enabled). |
| `translatedSummary` | `String` | No | Optional cached translation for recipient language. |
| `safetySeverity` | `Enum` | Yes | `none` \| `low` \| `medium` \| `high`. |
| `createdAt` | `Date` | Yes | Sent timestamp. |
| `expiresAt` | `Date` (TTL index `expireAfterSeconds: 0`) | Yes | Auto-purge (e.g., max 2h). |

### 2.5 `SafetyEvents` (TTL: 30 days)
Stores **anonymized** safety telemetry without raw conversation transcripts or PII.

| Field | Type | Required | Purpose |
|---|---|---|---|
| `_id` | `ObjectId` | Yes | Event ID. |
| `roomId` | `ObjectId \| null` | No | Optional room correlation (nulled after room purge if desired). |
| `source` | `Enum` | Yes | `peer_chat` \| `ai_companion` \| `user_report`. |
| `category` | `Enum` | Yes | `self_harm` \| `harassment` \| `medical_risk` \| `spam` \| `other`. |
| `severity` | `Enum` | Yes | `low` \| `medium` \| `high`. |
| `actionTaken` | `Enum` | Yes | `allow` \| `warn` \| `redact` \| `block` \| `room_terminated`. |
| `detectedBy` | `Enum` | Yes | `rule_tier1` \| `ai_tier2` \| `hybrid` \| `user_report`. |
| `detectorVersion` | `String` | Yes | Rule pack / prompt version (e.g., `rules-v1.0`). |
| `language` | `String` | No | Coarse language code (`en`, `hi`, `te`, `ta`, `hinglish`). |
| `createdAt` | `Date` | Yes | Occurrence timestamp. |
| `expiresAt` | `Date` (TTL index `expireAfterSeconds: 0`) | Yes | Auto-purge after 30 days. |

### 2.6 `MatchingMetadata` *(Phase 5 Decision: Kept In-Memory Only — NOT Persisted in MongoDB)*
> For maximum privacy in the single-process MVP, active semantic embeddings are stored strictly in bounded server-side memory (`SemanticMatchingService`, 15 min TTL, max 500 entries) and cleared immediately on match, cancel, disconnect, or session close. Raw concern text is never stored.
Temporary semantic vector record used only while a user is waiting in the match queue.

| Field | Type | Required | Purpose |
|---|---|---|---|
| `_id` | `ObjectId` | Yes | Record ID. |
| `sessionId` | `ObjectId` (unique ref `AnonymousSessions`) | Yes | Waiting session. |
| `topic` | `String` | Yes | Primary category filter. |
| `language` | `String` | Yes | Preferred language. |
| `concernEmbedding` | `[Number]` | No | Embedding vector computed from optional sanitized concern text. *(Raw concern text is discarded immediately after embedding.)* |
| `embeddingModel` | `String \| null` | No | Model identifier used to generate vector (prevents mismatched comparisons). |
| `createdAt` | `Date` | Yes | Enqueue time. |
| `expiresAt` | `Date` (TTL index `expireAfterSeconds: 0`) | Yes | Auto-delete after 30 min idle. |

---

## 3. Recommended Indexes

- `AnonymousSessions`: unique on `tokenHash`; TTL on `expiresAt`; compound on `{ status, currentRoomId }`.
- `UserPreferences`: unique on `sessionId`; TTL on `expiresAt`.
- `ChatRooms`: unique on `roomCode`; index on `participantSessionIds`; TTL on `expiresAt`.
- `MatchingMetadata`: unique on `sessionId`; compound on `{ topic, createdAt }`; TTL on `expiresAt`.
- `SafetyEvents`: compound on `{ category, severity, createdAt }`; TTL on `expiresAt`.
