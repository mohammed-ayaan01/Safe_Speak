import { Router } from 'express';
import { validateBody } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { requireSession } from '../middleware/auth.js';
import {
  CompanionSchema,
  SafetyCheckSchema,
  TranslateSchema,
} from '../validation/schemas.js';
import {
  chatCompanionServerSide,
  checkSafetyServerSide,
  translateTextServerSide,
} from '../services/aiOrchestrator.js';
import { recordSafetyEvent } from '../services/sessionService.js';

const router = Router();

// All AI calls require a valid temporary session token and rate limiting.
router.use(aiLimiter, requireSession);

router.post('/safety-check', validateBody(SafetyCheckSchema), async (req, res, next) => {
  try {
    const language = req.validatedBody.language || req.session.language;
    const result = await checkSafetyServerSide(req.validatedBody.text, { language });
    if (result.severityLevel >= 2) {
      await recordSafetyEvent({
        source: 'peer_chat',
        category: result.category,
        severity: result.severity,
        severityLevel: result.severityLevel,
        confidenceBand: result.confidenceBand,
        classificationStatus: result.classificationStatus,
        actionTaken: result.action,
        detectedBy: result.detectedBy,
        detectorVersion: result.detectorVersion,
        language,
      });
    }
    // Never expose internal confidenceBand to ordinary client responses
    const { confidenceBand: _omit, ...publicResult } = result;
    res.json({ ok: true, ...publicResult });
  } catch (err) {
    next(err);
  }
});

router.post('/translate', validateBody(TranslateSchema), async (req, res, next) => {
  try {
    const result = await translateTextServerSide(
      req.validatedBody.text,
      req.validatedBody.targetLang,
      req.session.language
    );
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/companion', validateBody(CompanionSchema), async (req, res, next) => {
  try {
    const result = await chatCompanionServerSide({
      message: req.validatedBody.message,
      topic: req.validatedBody.topic || req.session.topic,
      targetLang: req.validatedBody.targetLang || req.session.language,
      history: req.validatedBody.history,
    });

    if (result.requiresHelpline) {
      await recordSafetyEvent({
        source: 'ai_companion',
        category: 'self_harm',
        severity: 'high',
        actionTaken: 'escalate_helpline',
        detectedBy: 'hybrid',
        language: req.validatedBody.targetLang || req.session.language,
      });
    }

    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
