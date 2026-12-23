import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function checkOrigin(req, res, next) {
  if (!UNSAFE_METHODS.has(req.method)) {
    return next();
  }
  const origin = req.headers.origin;
  if (origin && !env.clientOrigins.includes(origin)) {
    return next(new AppError(403, 'FORBIDDEN', 'Origin tidak diizinkan'));
  }
  return next();
}
