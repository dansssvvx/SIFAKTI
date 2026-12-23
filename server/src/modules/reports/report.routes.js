import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { uploadPhotos } from '../../middlewares/upload.js';
import {
  createReportController,
  getReportDetailController,
  listReportsController,
  updateReportController,
} from './report.controller.js';

export const reportsRouter = Router();

reportsRouter.use(authenticate);
reportsRouter.get('/', listReportsController);
reportsRouter.post('/', authorize('STUDENT'), uploadPhotos, createReportController);
reportsRouter.get('/:id', getReportDetailController);
reportsRouter.patch('/:id', authorize('STUDENT'), updateReportController);
