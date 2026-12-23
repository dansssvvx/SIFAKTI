import {
  optionalString,
  positiveInt,
  requireString,
  validationError,
} from '../../lib/validation.js';

export function validateReportCreate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data laporan tidak valid', 'body');
  }
  return {
    title: requireString(body.title, 'title', { min: 5, max: 120 }),
    description: requireString(body.description, 'description', { min: 10, max: 2000 }),
    categoryId: positiveInt(body.categoryId, 'categoryId'),
    locationId: positiveInt(body.locationId, 'locationId'),
  };
}

export function validateNote(body = {}, { required = false } = {}) {
  if (required) {
    return requireString(body.note, 'note', { min: 10, max: 1000 });
  }
  return optionalString(body.note, 'note', { max: 1000 });
}
