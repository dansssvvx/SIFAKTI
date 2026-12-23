import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { uploadPhotos } from '../../middlewares/upload.js';
import {
  createReportController,
  getReportDetailController,
} from './report.controller.js';

export const reportsRouter = Router();

reportsRouter.use(authenticate);
reportsRouter.post('/', authorize('STUDENT'), uploadPhotos, createReportController);
reportsRouter.get('/:id', getReportDetailController);
