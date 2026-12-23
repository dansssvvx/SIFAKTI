import { makeCategory, makeLocation, TEST_PASSWORD } from './factories.js';

export const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

export const JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
]);

export const WEBP_BYTES = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

export function imageFile({ bytes = PNG_BYTES, name = 'bukti.png', type = 'image/png' } = {}) {
  return new File([bytes], name, { type });
}

export function reportForm({
  title = 'Keran bocor di laboratorium',
  description = 'Keran wastafel di laboratorium bocor dan air menggenang di lantai.',
  categoryId,
  locationId,
  photos = [],
} = {}) {
  const form = new FormData();
  form.append('title', title);
  form.append('description', description);
  form.append('categoryId', String(categoryId));
  form.append('locationId', String(locationId));
  for (const photo of photos) {
    form.append('photos', photo);
  }
  return form;
}

export function noteForm({ note, photos = [] } = {}) {
  const form = new FormData();
  if (note !== undefined) {
    form.append('note', note);
  }
  for (const photo of photos) {
    form.append('photos', photo);
  }
  return form;
}

export async function createReport(client, overrides = {}) {
  const category = overrides.categoryId === undefined ? await makeCategory() : null;
  const location = overrides.locationId === undefined ? await makeLocation() : null;
  const photos =
    Object.hasOwn(overrides, 'photos') ? overrides.photos : [imageFile()];
  const form = reportForm({
    title: overrides.title,
    description: overrides.description,
    categoryId: overrides.categoryId ?? category.id,
    locationId: overrides.locationId ?? location.id,
    photos,
  });
  return client.post('/api/reports', form);
}
