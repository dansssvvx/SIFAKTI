import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import {
  createCategoryController,
  deleteCategoryController,
  listCategoriesController,
  updateCategoryController,
} from './category.controller.js';

export const categoriesRouter = Router();

categoriesRouter.use(authenticate);
categoriesRouter.get('/', listCategoriesController);
categoriesRouter.post('/', authorize('ADMIN'), createCategoryController);
categoriesRouter.patch('/:id', authorize('ADMIN'), updateCategoryController);
categoriesRouter.delete('/:id', authorize('ADMIN'), deleteCategoryController);
