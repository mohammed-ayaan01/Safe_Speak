import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { getAiStatus } from '../services/aiOrchestrator.js';
import { sttService } from '../services/sttService.js';
import { env } from '../config/env.js';

const router = Router();

function buildHealthPayload() {
  const db = getDbStatus();
  const ai = getAiStatus();
  const stt = sttService.getStatus();
  return {
    ok: true,
    service: 'safespeak-api',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    database: db,
    ai,
    speechToText: {
      provider: stt.provider,
      configured: stt.configured,
    },
    timestamp: new Date().toISOString(),
  };
}

router.get('/', (_req, res) => {
  res.json(buildHealthPayload());
});

router.get('/ready', (_req, res) => {
  const db = getDbStatus();
  const ready = !db.configured || db.connected;
  res.status(ready ? 200 : 503).json({
    ok: ready,
    database: db,
    timestamp: new Date().toISOString(),
  });
});

export default router;
