import { AppError } from './errors.js';

export function validationError(message, field) {
  return new AppError(400, 'VALIDATION_ERROR', message, { field });
}

export function requireString(value, field, { min = 1, max = 1000 } = {}) {
  if (typeof value !== 'string') {
    throw validationError(`${field} wajib diisi`, field);
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw validationError(`${field} minimal ${min} karakter`, field);
  }
  if (trimmed.length > max) {
    throw validationError(`${field} maksimal ${max} karakter`, field);
  }
  return trimmed;
}

export function optionalString(value, field, { max = 1000 } = {}) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw validationError(`${field} harus berupa teks`, field);
  }
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed.length > max) {
    throw validationError(`${field} maksimal ${max} karakter`, field);
  }
  return trimmed;
}

export function positiveInt(value, field) {
  let number;
  if (typeof value === 'number') {
    number = value;
  } else if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    number = Number(value.trim());
  } else {
    throw validationError(`${field} harus berupa bilangan bulat positif`, field);
  }
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw validationError(`${field} harus berupa bilangan bulat positif`, field);
  }
  return number;
}

export function parseId(param) {
  return positiveInt(param, 'id');
}

export function parsePagination(query = {}) {
  const page = query.page === undefined ? 1 : positiveInt(query.page, 'page');
  const limit = query.limit === undefined ? 10 : positiveInt(query.limit, 'limit');
  if (limit > 50) {
    throw validationError('limit maksimal 50', 'limit');
  }
  return { page, limit, skip: (page - 1) * limit, take: limit };
}
