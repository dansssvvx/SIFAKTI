import {
  optionalString,
  parsePagination,
  positiveInt,
  requireString,
  validationError,
} from '../../lib/validation.js';

export const REPORT_STATUSES = [
  'PENDING',
  'VERIFIED',
  'REJECTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'COMPLETED',
];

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

export function validateReportUpdate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data pembaruan tidak valid', 'body');
  }
  const data = {};
  if (Object.hasOwn(body, 'title')) {
    data.title = requireString(body.title, 'title', { min: 5, max: 120 });
  }
  if (Object.hasOwn(body, 'description')) {
    data.description = requireString(body.description, 'description', { min: 10, max: 2000 });
  }
  if (Object.hasOwn(body, 'categoryId')) {
    data.categoryId = positiveInt(body.categoryId, 'categoryId');
  }
  if (Object.hasOwn(body, 'locationId')) {
    data.locationId = positiveInt(body.locationId, 'locationId');
  }
  if (Object.keys(data).length === 0) {
    throw validationError('Tidak ada field yang dapat diubah', 'body');
  }
  return data;
}

export function validateReportListQuery(query = {}) {
  const where = {};
  if (query.status !== undefined) {
    if (typeof query.status !== 'string' || !REPORT_STATUSES.includes(query.status)) {
      throw validationError('Status tidak valid', 'status');
    }
    where.status = query.status;
  }
  if (query.categoryId !== undefined) {
    where.categoryId = positiveInt(query.categoryId, 'categoryId');
  }
  if (query.locationId !== undefined) {
    where.locationId = positiveInt(query.locationId, 'locationId');
  }
  if (query.q !== undefined) {
    if (typeof query.q !== 'string') {
      throw validationError('Pencarian tidak valid', 'q');
    }
    const q = query.q.trim();
    if (q.length > 0) {
      where.OR = [{ title: { contains: q } }, { description: { contains: q } }];
    }
  }
  const { page, limit, skip, take } = parsePagination(query);
  return { where, page, limit, skip, take };
}

export function validateStartBody(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data mulai pengerjaan tidak valid', 'body');
  }
  return { note: optionalString(body.note, 'note', { max: 1000 }) };
}

export function validateCompleteBody(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data penyelesaian tidak valid', 'body');
  }
  return {
    note: requireString(body.note, 'note', { min: 10, max: 1000 }),
  };
}

export function validateVerifyBody(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data verifikasi tidak valid', 'body');
  }
  return { note: optionalString(body.note, 'note', { max: 1000 }) };
}

export function validateRejectBody(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data penolakan tidak valid', 'body');
  }
  return {
    reason: requireString(body.reason, 'reason', { min: 10, max: 1000 }),
  };
}

export function validateAssignBody(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data penugasan tidak valid', 'body');
  }
  return {
    officerId: positiveInt(body.officerId, 'officerId'),
    note: optionalString(body.note, 'note', { max: 1000 }),
  };
}

export function validateFeedbackBody(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Data umpan balik tidak valid', 'body');
  }
  const { rating } = body;
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw validationError('Rating harus berupa bilangan bulat 1 sampai 5', 'rating');
  }
  return {
    rating,
    comment: optionalString(body.comment, 'comment', { max: 1000 }),
  };
}

export function validateNote(body = {}, { required = false } = {}) {
  if (required) {
    return requireString(body.note, 'note', { min: 10, max: 1000 });
  }
  return optionalString(body.note, 'note', { max: 1000 });
}
