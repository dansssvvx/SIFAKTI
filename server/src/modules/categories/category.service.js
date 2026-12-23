import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { validateCategoryCreate, validateCategoryUpdate } from './category.validation.js';

export const CATEGORY_SELECT = {
  id: true,
  name: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

function mapCategoryError(error) {
  if (error?.code === 'P2002') {
    return new AppError(409, 'CATEGORY_NAME_TAKEN', 'Nama kategori sudah terdaftar', {
      field: 'name',
    });
  }
  if (error?.code === 'P2025') {
    return new AppError(404, 'NOT_FOUND', 'Kategori tidak ditemukan');
  }
  return error;
}

export async function listCategories() {
  const data = await prisma.category.findMany({
    select: CATEGORY_SELECT,
    orderBy: { name: 'asc' },
  });
  return { data };
}

export async function createCategory(body) {
  const data = validateCategoryCreate(body);
  try {
    const category = await prisma.category.create({
      data: { ...data, isActive: true },
      select: CATEGORY_SELECT,
    });
    return { category };
  } catch (error) {
    throw mapCategoryError(error);
  }
}

export async function updateCategory({ id, body }) {
  const data = validateCategoryUpdate(body);
  try {
    const category = await prisma.category.update({
      where: { id },
      data,
      select: CATEGORY_SELECT,
    });
    return { category };
  } catch (error) {
    throw mapCategoryError(error);
  }
}

export async function deactivateCategory(id) {
  try {
    await prisma.category.update({
      where: { id },
      data: { isActive: false },
      select: { id: true },
    });
  } catch (error) {
    throw mapCategoryError(error);
  }
}
