import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { AppError } from './lib/errors.js';
import { errorMiddleware } from './middlewares/error.js';

export function createApp({ uploadDir } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.uploadDir = uploadDir ? path.resolve(uploadDir) : env.uploadDir;

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', (req, res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan'));
  });

  app.use(errorMiddleware);

  return app;
}
