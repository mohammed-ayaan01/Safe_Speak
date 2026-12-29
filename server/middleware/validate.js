import { AppError } from './errorHandler.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.') || 'body'}: ${i.message}`)
        .join('; ');
      return next(new AppError(`Validation failed: ${msg}`, 400, 'VALIDATION_ERROR'));
    }
    req.validatedBody = parsed.data;
    return next();
  };
}
