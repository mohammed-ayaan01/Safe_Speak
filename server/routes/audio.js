import express, { Router } from 'express';
import { requireSession } from '../middleware/auth.js';
import { audioLimiter } from '../middleware/rateLimit.js';
import { env } from '../config/env.js';
import { sttService as defaultSttService } from '../services/sttService.js';

export function createAudioRouter({ sttService = defaultSttService } = {}) {
  const router = Router();

  // Accept bounded binary audio directly in memory (zero disk storage).
  // Use a slightly higher express.raw cap so oversized payloads hit our explicit 413 check cleanly.
  const rawAudioParser = express.raw({
    type: '*/*',
    limit: env.MAX_AUDIO_BYTES + 1024 * 1024,
  });

  router.get('/status', requireSession, (_req, res) => {
    res.json({ ok: true, ...sttService.getStatus() });
  });

  router.post(
    '/transcribe',
    audioLimiter,
    requireSession,
    rawAudioParser,
    async (req, res, next) => {
      try {
        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const mimeType = req.headers['content-type'] || '';
        const languageHint =
          typeof req.headers['x-audio-language'] === 'string'
            ? req.headers['x-audio-language'].trim()
            : req.session.language;
        const durationHeader = req.headers['x-audio-duration-seconds'];
        const durationSeconds =
          durationHeader !== undefined ? Number(durationHeader) : undefined;

        const result = await sttService.transcribeBuffer({
          buffer,
          mimeType,
          languageHint,
          durationSeconds,
        });

        // Never log audio bytes or transcription text.
        res.json({ ok: true, ...result });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
