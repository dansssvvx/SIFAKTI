import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assignReportViaApi, login, logout, uniqueEmail } from './helpers.js';

const fixtureDir = path.dirname(fileURLToPath(import.meta.url));

test.describe('officer task handling', () => {
  test('lists own tasks, handles an assigned report, and hides other officers tasks', async ({
    page,
    request,
  }) => {
    const suffix = uniqueEmail('tugas').split('@')[0];
    const titleA = `Proyektor ruang kelas mati ${suffix}`;
    const titleB = `Kipas angin laboratorium rusak ${suffix}`;

    const reportA = await assignReportViaApi(request, {
      title: titleA,
      officerEmail: 'petugas1@sifakti.test',
    });
    const reportB = await assignReportViaApi(request, {
      title: titleB,
      officerEmail: 'petugas2@sifakti.test',
    });
    expect(reportA.status).toBe('ASSIGNED');
    expect(reportB.status).toBe('ASSIGNED');

    await login(page, 'petugas1@sifakti.test');
    await expect(page).toHaveURL(/\/petugas$/);

    const rowA = page.getByRole('row').filter({ hasText: titleA });
    await expect(rowA).toBeVisible();
    await expect(rowA.locator('.badge[data-status="ASSIGNED"]')).toBeVisible();
    await expect(page.getByText(titleB)).toHaveCount(0);

    await rowA.getByRole('link', { name: 'Lihat tugas' }).click();
    await expect(page).toHaveURL(new RegExp(`/laporan/${reportA.id}$`));
    await expect(page.locator('.badge[data-status="ASSIGNED"]')).toBeVisible();

    const dialog = page.getByRole('dialog');

    await page.getByRole('button', { name: 'Mulai penanganan' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Catatan', { exact: true }).fill('Pengecekan awal');
    await dialog.getByRole('button', { name: 'Mulai sekarang' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.locator('.badge[data-status="IN_PROGRESS"]')).toBeVisible();
    await expect(page.getByText('Penanganan laporan berhasil dimulai.')).toBeVisible();
    await expect(page.getByText('Pengecekan awal')).toBeVisible();

    await page.getByRole('button', { name: 'Selesaikan penanganan' }).click();
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Tandai selesai' }).click();
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText('Catatan penyelesaian minimal 10 karakter.'),
    ).toBeVisible();
    await expect(
      dialog.getByText('Foto hasil penanganan minimal 1 foto.'),
    ).toBeVisible();

    await dialog.getByLabel('Catatan penyelesaian').fill('Proyektor sudah diganti');
    await dialog
      .getByLabel('Foto hasil penanganan')
      .setInputFiles(path.join(fixtureDir, 'fixtures', 'bukti.png'));
    await expect(dialog.getByAltText('Pratinjau foto 1')).toBeVisible();
    await dialog.getByRole('button', { name: 'Tandai selesai' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.locator('.badge[data-status="COMPLETED"]')).toBeVisible();
    await expect(page.getByText('Laporan berhasil ditandai selesai.')).toBeVisible();
    await expect(page.getByText('Proyektor sudah diganti')).toBeVisible();

    const completionPhoto = page
      .locator('.timeline-item')
      .filter({ hasText: 'Proyektor sudah diganti' })
      .locator('.gallery img')
      .first();
    await expect(completionPhoto).toBeVisible();
    await expect
      .poll(() => completionPhoto.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);

    await page.goto(`/laporan/${reportB.id}`);
    await expect(
      page.getByRole('heading', { name: 'Laporan tidak ditemukan' }),
    ).toBeVisible();

    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
  });
});
