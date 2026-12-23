import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import {
  createUserController,
  listUsersController,
  resetPasswordController,
  updateUserController,
} from './user.controller.js';

export const usersRouter = Router();

usersRouter.use(authenticate, authorize('ADMIN'));

usersRouter.get('/', listUsersController);
usersRouter.post('/', createUserController);
usersRouter.patch('/:id', updateUserController);
usersRouter.post('/:id/reset-password', resetPasswordController);
