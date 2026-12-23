import {
  optionalString,
  requireString,
  validationError,
} from '../../lib/validation.js';

export function validateCategoryCreate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data kategori tidak valid', 'body');
  }
  return {
    name: requireString(body.name, 'name', { min: 2, max: 100 }),
    description: optionalString(body.description, 'description', { max: 255 }),
  };
}

export function validateCategoryUpdate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data pembaruan tidak valid', 'body');
  }
  const data = {};
  if (Object.hasOwn(body, 'name')) {
    data.name = requireString(body.name, 'name', { min: 2, max: 100 });
  }
  if (Object.hasOwn(body, 'description')) {
    data.description = optionalString(body.description, 'description', { max: 255 });
  }
  if (Object.hasOwn(body, 'isActive')) {
    if (typeof body.isActive !== 'boolean') {
      throw validationError('isActive harus berupa boolean', 'isActive');
    }
    data.isActive = body.isActive;
  }
  if (Object.keys(data).length === 0) {
    throw validationError('Tidak ada field yang dapat diubah', 'body');
  }
  return data;
}
