import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { uploadPhotos } from '../../middlewares/upload.js';
import {
  assignReportController,
  completeReportController,
  createFeedbackController,
  createReportController,
  getReportDetailController,
  listReportsController,
  rejectReportController,
  startReportController,
  updateReportController,
  verifyReportController,
} from './report.controller.js';

export const reportsRouter = Router();

reportsRouter.use(authenticate);
reportsRouter.get('/', listReportsController);
reportsRouter.post('/', authorize('STUDENT'), uploadPhotos, createReportController);
reportsRouter.get('/:id', getReportDetailController);
reportsRouter.patch('/:id', authorize('STUDENT'), updateReportController);
reportsRouter.post('/:id/verify', authorize('ADMIN'), verifyReportController);
reportsRouter.post('/:id/reject', authorize('ADMIN'), rejectReportController);
reportsRouter.post('/:id/assign', authorize('ADMIN'), assignReportController);
reportsRouter.post(
  '/:id/start',
  authorize('OFFICER'),
  uploadPhotos,
  startReportController,
);
reportsRouter.post(
  '/:id/complete',
  authorize('OFFICER'),
  uploadPhotos,
  completeReportController,
);
reportsRouter.post(
  '/:id/feedback',
  authorize('STUDENT'),
  createFeedbackController,
);
