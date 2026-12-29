import { AppError } from './errorHandler.js';
import { verifySessionToken } from '../services/sessionService.js';
import { SESSION_COOKIE_NAME, parseCookies } from '../utils/cookies.js';

export function extractTokenFromRequest(req) {
  // 1. Preferred: HttpOnly session cookie (inaccessible to client JS / XSS)
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  // 2. Fallback for API clients / automated tests
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const headerToken = req.headers['x-session-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  return null;
}

export function extractTokenFromSocket(socket) {
  const cookies = parseCookies(socket.handshake.headers?.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  if (typeof socket.handshake.auth?.token === 'string' && socket.handshake.auth.token.trim()) {
    return socket.handshake.auth.token.trim();
  }
  return null;
}

export async function requireSession(req, _res, next) {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      return next(new AppError('Missing session token.', 401, 'UNAUTHORIZED'));
    }
    const session = await verifySessionToken(token);
    if (!session) {
      return next(new AppError('Session is invalid or expired.', 401, 'SESSION_EXPIRED'));
    }
    req.session = session;
    return next();
  } catch (err) {
    return next(err);
  }
}
