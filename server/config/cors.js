import { env } from './env.js';

function isAllowedOrigin(origin) {
  // Allow non-browser / server-to-server / curl requests with no Origin header
  if (!origin) return true;
  if (env.allowedOrigins.includes(origin)) return true;
  return false;
}

export const expressCorsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    const err = new Error('CORS origin not allowed.');
    err.statusCode = 403;
    return callback(err);
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Session-Token'],
  credentials: true,
  maxAge: 600,
};

export const socketCorsOptions = {
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS origin not allowed.'));
  },
  methods: ['GET', 'POST'],
  credentials: true,
};
