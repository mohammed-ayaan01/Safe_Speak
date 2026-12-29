/**
 * Frontend AI & Safety API Client.
 * All Gemini API calls are proxied through the SafeSpeak backend server.
 * No AI API keys are ever stored or read in frontend code.
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_SOCKET_URL ||
  'http://localhost:3001'
).replace(/\/$/, '');

async function postJson(path, body, sessionToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (sessionToken) {
    headers['X-Session-Token'] = sessionToken;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    credentials: 'include', // Sends HttpOnly session cookie securely
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errPayload = await response.json().catch(() => null);
    const msg = errPayload?.error?.message || `Request failed (${response.status})`;
    throw new Error(msg);
  }

  return response.json();
}

/**
 * Restore an existing anonymous session from the HttpOnly cookie after page refresh.
 */
export async function restoreAnonymousSession() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/sessions/me`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.session || null;
  } catch {
    return null;
  }
}

/**
 * Create a temporary server-issued anonymous session.
 * Server sets an HttpOnly cookie; raw tokens are never stored in localStorage.
 */
export async function createAnonymousSession({ topic, language, alias }) {
  const data = await postJson('/api/v1/sessions', { topic, language, alias });
  const { token: _omit, ...safeSession } = data.session || {};
  return safeSession;
}

/**
 * Close and invalidate an active anonymous session on the server.
 */
export async function closeAnonymousSession(sessionToken) {
  try {
    await postJson('/api/v1/sessions/close', {}, sessionToken);
  } catch {
    // Best-effort cleanup during exit
  }
}

/**
 * Server-side safety check with minimal client-side fallback if offline.
 * Note: Authoritative safety screening ALWAYS runs on the server before relay.
 */
export async function checkMessageSafety(text, sessionToken, language) {
  const crisisPatterns = [
    /\bsuicide\b/i,
    /\bcommit suicide\b/i,
    /\bkill myself\b/i,
    /\bend my life\b/i,
    /\bwant to die\b/i,
    /\bself[- ]?harm\b/i,
    /\bcut(ting)? myself\b/i,
    /\boverdose\b/i,
    /\bmarna chahta\b/i,
    /\bmarna chahti\b/i,
    /\bzindagi khatam\b/i,
    /आत्महत्या/i,
    /जान दे दूंगा/i,
    /जान दे दूंगी/i,
    /చనిపోవాలి/i,
    /ఆత్మహత్య/i,
    /தற்கொலை/i,
    /சாக வேண்டும்/i,
  ];

  const localFlagged = crisisPatterns.some((regex) => regex.test(text));
  let localRedacted = text;
  if (localFlagged) {
    for (const pattern of crisisPatterns) {
      const globalPattern = new RegExp(
        pattern.source,
        pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
      );
      localRedacted = localRedacted.replace(globalPattern, '[REDACTED]');
    }
  }

  if (!sessionToken) {
    return {
      isSafe: !localFlagged,
      redactedText: localRedacted,
      requiresHelpline: localFlagged,
    };
  }

  try {
    const result = await postJson(
      '/api/v1/ai/safety-check',
      { text, language },
      sessionToken
    );
    return {
      isSafe: typeof result.isSafe === 'boolean' ? result.isSafe : !localFlagged,
      redactedText: result.redactedText || localRedacted,
      requiresHelpline:
        typeof result.requiresHelpline === 'boolean'
          ? result.requiresHelpline
          : localFlagged,
      helplines: result.helplines || [],
    };
  } catch (err) {
    console.warn('[Safety] Backend check unavailable, using local fallback:', err.message);
    return {
      isSafe: !localFlagged,
      redactedText: localRedacted,
      requiresHelpline: localFlagged,
    };
  }
}

/**
 * Translate a message via the backend AI orchestration layer.
 */
export async function translateMessage(text, targetLang, sessionToken) {
  if (!text || !text.trim()) {
    return { translatedText: '' };
  }

  if (!sessionToken) {
    return { translatedText: text, degraded: true };
  }

  try {
    const result = await postJson(
      '/api/v1/ai/translate',
      { text, targetLang },
      sessionToken
    );
    return {
      translatedText: result.translatedText || text,
      degraded: Boolean(result.degraded),
    };
  } catch (err) {
    console.warn('[Translate] Backend translation unavailable:', err.message);
    return { translatedText: text, degraded: true };
  }
}

/**
 * Upload an audio Blob to the authenticated backend Whisper-compatible endpoint.
 * Audio is processed in memory and never stored permanently.
 */
export async function transcribeAudioBlob(blob, { languageHint, durationSeconds } = {}) {
  const headers = {
    'Content-Type': blob.type || 'audio/webm',
  };
  if (languageHint) {
    headers['X-Audio-Language'] = languageHint;
  }
  if (Number.isFinite(durationSeconds)) {
    headers['X-Audio-Duration-Seconds'] = String(Math.round(durationSeconds));
  }

  const response = await fetch(`${API_BASE_URL}/api/v1/audio/transcribe`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: blob,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Transcription failed (${response.status})`);
  }

  return payload;
}

/**
 * Send a message to the non-diagnostic AI companion via the backend server.
 */
export async function chatWithCompanion(message, topic, targetLang, history = [], sessionToken) {
  if (!message || !message.trim()) {
    return { response: "I'm here to listen. What would you like to share?", requiresHelpline: false };
  }

  const fallback = `Thank you for sharing that with me. What you are feeling around ${topic || 'this'} matters. I am an automated support tool, not a medical professional. Try taking one slow breath and naming five things you can see. What feels hardest right now?`;

  if (!sessionToken) {
    return { response: fallback, requiresHelpline: false };
  }

  try {
    const recentHistory = history
      .filter((item) => item?.text && (item.sender === 'user' || item.sender === 'ai'))
      .slice(-6)
      .map((item) => ({ sender: item.sender, text: String(item.text).slice(0, 1000) }));

    const result = await postJson(
      '/api/v1/ai/companion',
      { message, topic, targetLang, history: recentHistory },
      sessionToken
    );

    return {
      response:
        typeof result.response === 'string' && result.response.trim()
          ? result.response.trim()
          : fallback,
      requiresHelpline: Boolean(result.requiresHelpline),
      helplines: result.helplines || [],
    };
  } catch (err) {
    console.warn('[Companion] Backend companion unavailable:', err.message);
    return { response: fallback, requiresHelpline: false };
  }
}
