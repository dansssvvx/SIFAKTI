import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import {
  createLocationController,
  deleteLocationController,
  listLocationsController,
  updateLocationController,
} from './location.controller.js';

export const locationsRouter = Router();

locationsRouter.use(authenticate);
locationsRouter.get('/', listLocationsController);
locationsRouter.post('/', authorize('ADMIN'), createLocationController);
locationsRouter.patch('/:id', authorize('ADMIN'), updateLocationController);
locationsRouter.delete('/:id', authorize('ADMIN'), deleteLocationController);
