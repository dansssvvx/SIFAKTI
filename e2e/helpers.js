import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TEST_PASSWORD = 'Password123!';

const fixturePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures',
  'bukti.png',
);

export function uniqueEmail(prefix = 'mahasiswa') {
  const stamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}.${stamp}.${random}@sifakti.test`;
}

export async function login(page, email, password = TEST_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

export async function logout(page) {
  await page.getByRole('button', { name: 'Keluar' }).click();
  await page.waitForURL('**/login');
}

export async function createReportViaApi(
  request,
  {
    email = 'mahasiswa1@sifakti.test',
    title = `Laporan uji ${uniqueEmail('laporan')}`,
    categoryName = 'Listrik',
    locationName = 'Ruang A101',
    building = 'Gedung A',
  } = {},
) {
  const loginResponse = await request.post('/api/auth/login', {
    data: { email, password: TEST_PASSWORD },
  });
  if (!loginResponse.ok()) {
    throw new Error(
      `Gagal masuk sebagai ${email} (${loginResponse.status()}): ${await loginResponse.text()}`,
    );
  }

  const [categoryResponse, locationResponse] = await Promise.all([
    request.get('/api/categories'),
    request.get('/api/locations'),
  ]);
  if (!categoryResponse.ok() || !locationResponse.ok()) {
    throw new Error('Gagal memuat kategori atau lokasi untuk membuat laporan.');
  }
  const categories = (await categoryResponse.json()).data ?? [];
  const locations = (await locationResponse.json()).data ?? [];
  const category = categories.find((item) => item.name === categoryName);
  const location = locations.find(
    (item) => item.name === locationName && item.building === building,
  );
  if (!category) throw new Error(`Kategori tidak ditemukan: ${categoryName}`);
  if (!location) {
    throw new Error(`Lokasi tidak ditemukan: ${locationName} — ${building}`);
  }

  const reportResponse = await request.post('/api/reports', {
    multipart: {
      title,
      description: `Deskripsi untuk ${title} yang dibuat melalui API pengujian.`,
      categoryId: String(category.id),
      locationId: String(location.id),
      photos: {
        name: 'bukti.png',
        mimeType: 'image/png',
        buffer: fs.readFileSync(fixturePath),
      },
    },
  });
  if (reportResponse.status() !== 201) {
    throw new Error(
      `Gagal membuat laporan (${reportResponse.status()}): ${await reportResponse.text()}`,
    );
  }
  const body = await reportResponse.json();
  return body.report;
}
