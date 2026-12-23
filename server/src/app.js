import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { AppError } from './lib/errors.js';
import { errorMiddleware } from './middlewares/error.js';
import { checkOrigin } from './middlewares/origin.js';
import { attachmentsRouter } from './modules/attachments/attachment.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { categoriesRouter } from './modules/categories/category.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { locationsRouter } from './modules/locations/location.routes.js';
import { reportsRouter } from './modules/reports/report.routes.js';
import { usersRouter } from './modules/users/user.routes.js';

export function createApp({ uploadDir } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.uploadDir = uploadDir ? path.resolve(uploadDir) : env.uploadDir;

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', checkOrigin);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/locations', locationsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/attachments', attachmentsRouter);

  app.use('/api', (req, res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan'));
  });

  const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  const indexFile = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexFile)) {
    app.use(express.static(clientDist, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      if (!req.headers.accept?.includes('text/html')) return next();
      return res.sendFile('index.html', { root: clientDist });
    });
  }

  app.use(errorMiddleware);

  return app;
}
