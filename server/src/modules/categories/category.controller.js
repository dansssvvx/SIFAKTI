import { parseId } from '../../lib/validation.js';
import {
  createCategory,
  deactivateCategory,
  listCategories,
  updateCategory,
} from './category.service.js';

export async function listCategoriesController(req, res) {
  res.json(await listCategories());
}

export async function createCategoryController(req, res) {
  const result = await createCategory(req.body);
  res.status(201).json(result);
}

export async function updateCategoryController(req, res) {
  const id = parseId(req.params.id);
  const result = await updateCategory({ id, body: req.body });
  res.json(result);
}

export async function deleteCategoryController(req, res) {
  const id = parseId(req.params.id);
  await deactivateCategory(id);
  res.status(204).end();
}
