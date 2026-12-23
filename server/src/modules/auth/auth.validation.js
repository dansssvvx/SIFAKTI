import { validationError } from '../../lib/validation.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  if (typeof value !== 'string') {
    throw validationError('Email wajib diisi', 'email');
  }
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > 255 || !EMAIL_PATTERN.test(email)) {
    throw validationError('Format email tidak valid', 'email');
  }
  return email;
}

export function validateName(value) {
  if (typeof value !== 'string') {
    throw validationError('Nama wajib diisi', 'name');
  }
  const name = value.trim();
  if (name.length === 0) {
    throw validationError('Nama wajib diisi', 'name');
  }
  if (name.length > 100) {
    throw validationError('Nama maksimal 100 karakter', 'name');
  }
  return name;
}

export function validatePassword(value) {
  if (typeof value !== 'string') {
    throw validationError('Password wajib diisi', 'password');
  }
  const bytes = Buffer.byteLength(value);
  if (bytes < 8) {
    throw validationError('Password minimal 8 karakter', 'password');
  }
  if (bytes > 72) {
    throw validationError('Password maksimal 72 byte', 'password');
  }
  return value;
}

export function validateLoginBody(body = {}) {
  return {
    email: normalizeEmail(body.email),
    password: validateLoginPassword(body.password),
  };
}

function validateLoginPassword(value) {
  if (typeof value !== 'string' || value.length === 0) {
    throw validationError('Password wajib diisi', 'password');
  }
  return value;
}
