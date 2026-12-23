import { parsePagination, validationError } from '../../lib/validation.js';
import {
  normalizeEmail,
  validateName,
  validatePassword,
} from '../auth/auth.validation.js';

export const ROLES = ['STUDENT', 'OFFICER', 'ADMIN'];

export function validateCreateUser(body = {}) {
  if (!body || typeof body !== 'object') {
    throw validationError('Data pengguna tidak valid', 'body');
  }
  if (!ROLES.includes(body.role)) {
    throw validationError('Role tidak valid', 'role');
  }
  return {
    name: validateName(body.name),
    email: normalizeEmail(body.email),
    password: validatePassword(body.password),
    role: body.role,
  };
}

export function validateUpdateUser(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data pembaruan tidak valid', 'body');
  }
  const data = {};
  if (Object.hasOwn(body, 'name')) {
    data.name = validateName(body.name);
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

export function validateResetPassword(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data password tidak valid', 'newPassword');
  }
  return { newPassword: validatePassword(body.newPassword) };
}

export function validateUserListQuery(query = {}) {
  const where = {};
  if (query.role !== undefined) {
    if (typeof query.role !== 'string' || !ROLES.includes(query.role)) {
      throw validationError('Role tidak valid', 'role');
    }
    where.role = query.role;
  }
  if (query.isActive !== undefined) {
    if (query.isActive === 'true' || query.isActive === true) {
      where.isActive = true;
    } else if (query.isActive === 'false' || query.isActive === false) {
      where.isActive = false;
    } else {
      throw validationError('isActive harus true atau false', 'isActive');
    }
  }
  if (query.q !== undefined) {
    if (typeof query.q !== 'string') {
      throw validationError('Pencarian tidak valid', 'q');
    }
    const q = query.q.trim();
    if (q.length > 0) {
      where.OR = [{ name: { contains: q } }, { email: { contains: q } }];
    }
  }
  const pagination = parsePagination(query);
  return { where, ...pagination };
}
