import { createServer } from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { env } from './config/env.js';
import { expressCorsOptions, socketCorsOptions } from './config/cors.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRouter from './routes/health.js';
import { createSessionsRouter } from './routes/sessions.js';
import { createAudioRouter } from './routes/audio.js';
import aiRouter from './routes/ai.js';
import { MatchmakingService } from './services/matchmakingService.js';
import { registerSocketHandlers } from './sockets/index.js';

export function createAppServer(options = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors(expressCorsOptions));
  app.use(express.json({ limit: '32kb' }));

  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: socketCorsOptions,
    maxHttpBufferSize: 64 * 1024, // 64 KB cap for chat socket messages
  });

  const matchmaking = new MatchmakingService();
  const { forceCloseSession } = registerSocketHandlers(io, matchmaking, options);

  // Health endpoints (unthrottled for probes)
  app.use('/health', healthRouter);
  app.use('/api/v1/health', healthRouter);

  // Rate-limited REST API routes
  app.use('/api/v1', apiLimiter);
  app.use(
    '/api/v1/sessions',
    createSessionsRouter({ matchmaking, onSessionClosed: forceCloseSession })
  );
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/audio', createAudioRouter({ sttService: options.sttService }));

  // Centralized 404 & error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, httpServer, io, matchmaking };
}

async function start() {
  for (const warning of env.warnings) {
    console.warn(`[Config Warning] ${warning}`);
  }

  try {
    await connectDatabase();
  } catch (err) {
    console.error('[DB] Startup connection failed:', err.message);
    if (env.NODE_ENV === 'production') {
      process.exit(1);
    }
    console.warn('[DB] Continuing in non-production mode without active DB connection.');
  }

  const { httpServer, io } = createAppServer();

  httpServer.listen(env.PORT, () => {
    console.log(`SafeSpeak server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal) => {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    io.close();
    httpServer.close(async () => {
      await disconnectDatabase();
      console.log('[Server] Shutdown complete.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// Start server only when executed directly (allows automated tests to import createAppServer)
const isDirectRun =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('server/index.js');

if (isDirectRun) {
  start();
}
