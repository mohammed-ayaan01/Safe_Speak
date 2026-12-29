export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
  }
}

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

// Centralized Express error handler — never leaks stack traces in production
// or logs sensitive request bodies.
export function errorHandler(err, req, res, _next) {
  const statusCode =
    Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  const isClientError = statusCode < 500;
  const code = err?.code || (isClientError ? 'BAD_REQUEST' : 'INTERNAL_ERROR');
  const message = isClientError
    ? err.message || 'Request could not be processed.'
    : 'An unexpected server error occurred.';

  console.error(
    JSON.stringify({
      level: isClientError ? 'warn' : 'error',
      event: 'http_error',
      method: req.method,
      path: req.originalUrl,
      statusCode,
      code,
      // Never log req.body, headers, tokens, or message text
      error: err?.message,
    })
  );

  res.status(statusCode).json({
    ok: false,
    error: {
      code,
      message,
    },
  });
}
