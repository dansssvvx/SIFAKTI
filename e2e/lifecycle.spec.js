import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEST_PASSWORD, login, logout, uniqueEmail } from './helpers.js';

const fixtureDir = path.dirname(fileURLToPath(import.meta.url));
const proofPhoto = path.join(fixtureDir, 'fixtures', 'bukti.png');

test.describe('full report lifecycle', () => {
  test('student reports, admin assigns, officer completes, and the student gives feedback', async ({
    page,
  }) => {
    const email = uniqueEmail('lifecycle');
    const suffix = email.split('@')[0];
    const title = `Lampu koridor lantai dua mati ${suffix}`;

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Mahasiswa Uji');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD);
    await page.getByRole('button', { name: 'Daftar', exact: true }).click();
    await expect(page).toHaveURL(/\/mahasiswa$/);
    await expect(
      page.getByRole('heading', { name: 'Halo, Mahasiswa Uji' }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Buat laporan' }).click();
    await expect(page).toHaveURL(/\/mahasiswa\/laporan\/baru$/);
    await page.getByLabel('Judul laporan').fill(title);
    await page
      .getByLabel('Deskripsi')
      .fill('Lampu koridor lantai dua mati sejak kemarin sore.');
    await page.getByLabel('Kategori').selectOption({ label: 'Listrik' });
    await page
      .getByLabel('Lokasi')
      .selectOption({ label: 'Ruang A101 — Gedung A' });
    await page.getByLabel('Foto bukti').setInputFiles(proofPhoto);
    await expect(page.getByAltText('Pratinjau foto 1')).toBeVisible();
    await page.getByRole('button', { name: 'Kirim laporan' }).click();

    await expect(page).toHaveURL(/\/laporan\/\d+$/);
    const reportId = Number(new URL(page.url()).pathname.split('/').pop());
    const pendingBadge = page.locator('.badge[data-status="PENDING"]');
    await expect(pendingBadge).toBeVisible();
    await expect(pendingBadge).toContainText('Menunggu verifikasi');
    await expect(page.getByText('Laporan dibuat')).toBeVisible();

    await logout(page);
    await login(page, 'admin@sifakti.test');
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole('link', { name: 'Laporan', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/laporan$/);
    await page.getByLabel('Cari laporan').fill(title);
    await page.getByRole('button', { name: 'Terapkan', exact: true }).click();

    const adminRow = page.getByRole('row').filter({ hasText: title });
    await expect(adminRow).toBeVisible();
    await adminRow.getByRole('link', { name: 'Lihat detail' }).click();
    await expect(page).toHaveURL(new RegExp(`/laporan/${reportId}$`));

    const dialog = page.getByRole('dialog');

    await page.getByRole('button', { name: 'Verifikasi', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Verifikasi laporan' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.badge[data-status="VERIFIED"]')).toBeVisible();

    await page.getByRole('button', { name: 'Tugaskan petugas' }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Petugas')).toBeEnabled();
    await dialog.getByLabel('Petugas').selectOption({ label: 'Petugas Satu' });
    await dialog.getByRole('button', { name: 'Tugaskan', exact: true }).click();
    await expect(dialog).toBeHidden();
    const assignedBadge = page.locator('.badge[data-status="ASSIGNED"]');
    await expect(assignedBadge).toBeVisible();
    await expect(assignedBadge).toContainText('Ditugaskan');

    await logout(page);
    await login(page, 'petugas1@sifakti.test');
    await expect(page).toHaveURL(/\/petugas$/);

    const officerRow = page.getByRole('row').filter({ hasText: title });
    await expect(officerRow).toBeVisible();
    await officerRow.getByRole('link', { name: 'Lihat tugas' }).click();
    await expect(page).toHaveURL(new RegExp(`/laporan/${reportId}$`));

    await page.getByRole('button', { name: 'Mulai penanganan' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Catatan', { exact: true }).fill('Pengecekan');
    await dialog.getByRole('button', { name: 'Mulai sekarang' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.badge[data-status="IN_PROGRESS"]')).toBeVisible();

    await page.getByRole('button', { name: 'Selesaikan penanganan' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Catatan penyelesaian').fill('Perbaikan selesai');
    await dialog.getByLabel('Foto hasil penanganan').setInputFiles(proofPhoto);
    await expect(dialog.getByAltText('Pratinjau foto 1')).toBeVisible();
    await dialog.getByRole('button', { name: 'Tandai selesai' }).click();
    await expect(dialog).toBeHidden();
    const completedBadge = page.locator('.badge[data-status="COMPLETED"]');
    await expect(completedBadge).toBeVisible();
    await expect(completedBadge).toContainText('Selesai');
    await expect(page.getByText('Perbaikan selesai')).toBeVisible();

    await logout(page);
    await login(page, email, TEST_PASSWORD);
    await expect(page).toHaveURL(/\/mahasiswa$/);

    const studentRow = page.getByRole('row').filter({ hasText: title });
    await expect(studentRow).toBeVisible();
    await studentRow.getByRole('link', { name: 'Lihat detail' }).click();
    await expect(page).toHaveURL(new RegExp(`/laporan/${reportId}$`));
    await expect(page.locator('.badge[data-status="COMPLETED"]')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Beri penilaian' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Kirim penilaian' }).click();
    await expect(
      page.getByText('Pilih rating 1 sampai 5 terlebih dahulu.'),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Beri penilaian' }),
    ).toBeVisible();

    await page.getByRole('radio', { name: 'Bintang 5', exact: true }).check();
    await page.getByLabel('Komentar').fill('Penanganan cepat');
    await page.getByRole('button', { name: 'Kirim penilaian' }).click();

    await expect(
      page.getByRole('heading', { name: 'Penilaian Anda' }),
    ).toBeVisible();
    await expect(
      page.getByText('Terima kasih, penilaian Anda berhasil dikirim.'),
    ).toBeVisible();
    await expect(page.getByText('5 dari 5')).toBeVisible();
    await expect(page.getByText('Penanganan cepat')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Kirim penilaian' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('radio', { name: 'Bintang 5', exact: true }),
    ).toHaveCount(0);

    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Penilaian Anda' }),
    ).toBeVisible();
    await expect(page.getByText('5 dari 5')).toBeVisible();
    await expect(page.getByText('Penanganan cepat')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Kirim penilaian' }),
    ).toHaveCount(0);

    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
    await login(page, 'mahasiswa2@sifakti.test');
    await expect(page).toHaveURL(/\/mahasiswa$/);
    await expect(page.getByText(title)).toHaveCount(0);
    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
  });
});
