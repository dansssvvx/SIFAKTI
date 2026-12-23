import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { login, logout, uniqueEmail } from './helpers.js';

const fixtureDir = path.dirname(fileURLToPath(import.meta.url));

test.describe('student reporting', () => {
  test('creates, views, and edits a report with proof photo', async ({ page }) => {
    const title = `Proyektor kelas rusak ${uniqueEmail('laporan').split('@')[0]}`;
    const updatedTitle = `${title} (diperbarui)`;

    await login(page, 'mahasiswa1@sifakti.test');
    await expect(page).toHaveURL(/\/mahasiswa$/);

    await page.getByRole('link', { name: 'Buat laporan' }).click();
    await expect(page).toHaveURL(/\/mahasiswa\/laporan\/baru$/);

    await page.getByLabel('Judul laporan').fill(title);
    await page
      .getByLabel('Deskripsi')
      .fill('Proyektor di ruang kelas tidak menampilkan gambar saat perkuliahan berlangsung.');
    await page.getByLabel('Kategori').selectOption({ label: 'Listrik' });
    await page.getByLabel('Lokasi').selectOption({ label: 'Ruang A101 — Gedung A' });
    await page
      .getByLabel('Foto bukti')
      .setInputFiles(path.join(fixtureDir, 'fixtures', 'bukti.png'));
    await expect(page.getByAltText('Pratinjau foto 1')).toBeVisible();

    await page.getByRole('button', { name: 'Kirim laporan' }).click();

    await expect(page).toHaveURL(/\/laporan\/\d+$/);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText('Menunggu verifikasi')).toBeVisible();
    await expect(page.getByText('Laporan dibuat')).toBeVisible();
    const proofImage = page.locator('.gallery img').first();
    await expect(proofImage).toBeVisible();
    await expect
      .poll(() => proofImage.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);

    await page.getByRole('link', { name: 'Ubah laporan' }).click();
    await expect(page).toHaveURL(/\/mahasiswa\/laporan\/\d+\/edit$/);
    await expect(page.getByText('Foto bukti tidak dapat diubah.')).toBeVisible();

    await page.getByLabel('Judul laporan').fill(updatedTitle);
    await page.getByRole('button', { name: 'Simpan perubahan' }).click();

    await expect(page).toHaveURL(/\/laporan\/\d+$/);
    await expect(page.getByRole('heading', { name: updatedTitle })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: updatedTitle })).toBeVisible();

    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('shows validation messages when creating an empty report', async ({ page }) => {
    await login(page, 'mahasiswa1@sifakti.test');
    await page.getByRole('link', { name: 'Buat laporan' }).click();
    await expect(page).toHaveURL(/\/mahasiswa\/laporan\/baru$/);

    await page.getByRole('button', { name: 'Kirim laporan' }).click();

    await expect(page).toHaveURL(/\/mahasiswa\/laporan\/baru$/);
    await expect(page.getByText('Judul laporan wajib diisi.')).toBeVisible();
    await expect(page.getByText('Deskripsi wajib diisi.')).toBeVisible();
    await expect(page.getByText('Kategori wajib dipilih.')).toBeVisible();
    await expect(page.getByText('Lokasi wajib dipilih.')).toBeVisible();
    await expect(page.getByText('Foto bukti minimal 1 foto.')).toBeVisible();
  });
});
