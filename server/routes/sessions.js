import { Router } from 'express';
import { validateBody } from '../middleware/validate.js';
import { sessionLimiter } from '../middleware/rateLimit.js';
import { requireSession } from '../middleware/auth.js';
import { CreateSessionSchema, ReportSchema } from '../validation/schemas.js';
import { env } from '../config/env.js';
import { buildClearSessionCookie, buildSessionCookie } from '../utils/cookies.js';
import {
  closeSession,
  createSession,
  recordSafetyEvent,
} from '../services/sessionService.js';

export function createSessionsRouter({ matchmaking, onSessionClosed }) {
  const router = Router();

  router.post('/', sessionLimiter, validateBody(CreateSessionSchema), async (req, res, next) => {
    try {
      const session = await createSession(req.validatedBody);
      res.setHeader(
        'Set-Cookie',
        buildSessionCookie(session.token, env.SESSION_MAX_TTL_MINUTES * 60)
      );
      res.status(201).json({
        ok: true,
        // Token is set via HttpOnly cookie for browsers; returned here for API/test clients.
        session,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireSession, (req, res) => {
    const activeRoom = matchmaking.getRoomForSession(req.session.sessionId);
    res.json({
      ok: true,
      session: {
        sessionId: req.session.sessionId,
        alias: req.session.alias,
        emoji: req.session.emoji,
        language: req.session.language,
        topic: req.session.topic,
        expiresAt: req.session.expiresAt,
        activeRoom,
      },
    });
  });

  router.post('/close', requireSession, async (req, res, next) => {
    try {
      if (typeof onSessionClosed === 'function') {
        await onSessionClosed(req.session.sessionId);
      }
      await closeSession(req.session.tokenHash);
      res.setHeader('Set-Cookie', buildClearSessionCookie());
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/report', requireSession, validateBody(ReportSchema), async (req, res, next) => {
    try {
      await recordSafetyEvent({
        source: 'user_report',
        category: req.validatedBody.category,
        severity: 'medium',
        actionTaken: 'warn',
        detectedBy: 'user_report',
        language: req.session.language,
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
