import { z } from 'zod';
import { env } from '../config/env.js';

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/flac',
];

const MIME_TO_EXT = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'mp4',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/flac': 'flac',
};

const LANG_HINT_TO_ISO = {
  English: 'en',
  Hindi: 'hi',
  Telugu: 'te',
  Tamil: 'ta',
  // Hinglish is code-switched Hindi/English; omit forced ISO hint for better auto-detect
};

const WhisperResponseSchema = z.object({
  text: z.string().trim(),
  language: z.string().trim().optional(),
});

export function normalizeAudioMime(mimeHeader) {
  if (!mimeHeader || typeof mimeHeader !== 'string') return '';
  return mimeHeader.split(';')[0].trim().toLowerCase();
}

export function createSttService(options = {}) {
  const getConfig = options.getConfig || (() => ({
    provider: env.WHISPER_PROVIDER,
    apiUrl: env.WHISPER_API_URL,
    apiKey: env.WHISPER_API_KEY,
    model: env.WHISPER_MODEL,
    timeoutMs: env.WHISPER_TIMEOUT_MS,
    maxBytes: env.MAX_AUDIO_BYTES,
    maxSeconds: env.MAX_AUDIO_SECONDS,
  }));
  const fetchFn = options.fetchFn || globalThis.fetch;

  function getStatus() {
    const cfg = getConfig();
    const configured =
      cfg.provider !== 'disabled' &&
      Boolean(cfg.apiUrl) &&
      Boolean(cfg.apiKey);
    return {
      provider: cfg.provider,
      configured,
      maxBytes: cfg.maxBytes,
      maxSeconds: cfg.maxSeconds,
    };
  }

  /**
   * Transcribes an in-memory audio Buffer via a configurable Whisper-compatible API.
   * Never writes audio to disk and never logs audio bytes or transcript text.
   */
  async function transcribeBuffer({ buffer, mimeType, languageHint, durationSeconds }) {
    const cfg = getConfig();
    const cleanMime = normalizeAudioMime(mimeType);

    if (!ALLOWED_AUDIO_MIME_TYPES.includes(cleanMime)) {
      const err = new Error('Unsupported audio format. Use WebM, OGG, MP3, WAV, M4A, MP4, or FLAC.');
      err.statusCode = 400;
      err.code = 'UNSUPPORTED_AUDIO_TYPE';
      throw err;
    }

    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      const err = new Error('Audio recording is empty.');
      err.statusCode = 400;
      err.code = 'EMPTY_AUDIO';
      throw err;
    }

    if (buffer.length > cfg.maxBytes) {
      const sizeLabel =
        cfg.maxBytes >= 1024 * 1024
          ? `${(cfg.maxBytes / (1024 * 1024)).toFixed(0)} MB`
          : `${Math.max(1, Math.round(cfg.maxBytes / 1024))} KB`;
      const err = new Error(`Audio exceeds maximum size of ${sizeLabel}.`);
      err.statusCode = 413;
      err.code = 'AUDIO_TOO_LARGE';
      throw err;
    }

    if (durationSeconds !== undefined && durationSeconds !== null) {
      const num = Number(durationSeconds);
      if (!Number.isFinite(num) || num < 0 || num > cfg.maxSeconds) {
        const err = new Error(`Audio duration must be between 0 and ${cfg.maxSeconds} seconds.`);
        err.statusCode = 400;
        err.code = 'AUDIO_DURATION_EXCEEDED';
        throw err;
      }
    }

    if (cfg.provider === 'disabled' || !cfg.apiUrl || !cfg.apiKey) {
      const err = new Error(
        'Voice transcription service is not configured on the server. You can type your message directly.'
      );
      err.statusCode = 503;
      err.code = 'STT_UNAVAILABLE';
      throw err;
    }

    const ext = MIME_TO_EXT[cleanMime] || 'webm';
    const form = new FormData();
    const blob = new Blob([buffer], { type: cleanMime });
    form.append('file', blob, `recording.${ext}`);
    form.append('model', cfg.model || 'whisper-1');

    const isoHint = LANG_HINT_TO_ISO[languageHint];
    if (isoHint) {
      form.append('language', isoHint);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs || 15000);

    try {
      const response = await fetchFn(cfg.apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: form,
        signal: controller.signal,
      });

      if (!response.ok) {
        const err = new Error('Transcription provider could not process the audio.');
        err.statusCode = 502;
        err.code = 'STT_PROVIDER_ERROR';
        throw err;
      }

      const raw = await response.json();
      const parsed = WhisperResponseSchema.safeParse(raw);
      if (!parsed.success) {
        const err = new Error('Received invalid response from transcription provider.');
        err.statusCode = 502;
        err.code = 'STT_INVALID_RESPONSE';
        throw err;
      }

      return {
        transcript: parsed.data.text,
        detectedLanguage: parsed.data.language || null,
        provider: cfg.provider,
        requiresReview: true, // User must explicitly review & send
      };
    } catch (err) {
      if (err?.statusCode) throw err;
      const wrapped = new Error(
        err?.name === 'AbortError'
          ? 'Transcription request timed out. Please try a shorter recording.'
          : 'Voice transcription service is temporarily unavailable.'
      );
      wrapped.statusCode = err?.name === 'AbortError' ? 504 : 502;
      wrapped.code = err?.name === 'AbortError' ? 'STT_TIMEOUT' : 'STT_PROVIDER_ERROR';
      throw wrapped;
    } finally {
      clearTimeout(timer);
    }
  }

  return { transcribeBuffer, getStatus };
}

export const sttService = createSttService();
