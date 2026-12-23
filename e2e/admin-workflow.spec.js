import { expect, test } from '@playwright/test';
import { createReportViaApi, login, logout, uniqueEmail } from './helpers.js';

test.describe('admin monitoring and report actions', () => {
  test('monitors reports, verifies, assigns an officer, and rejects with a reason', async ({
    page,
    request,
  }) => {
    const suffix = uniqueEmail('laporan').split('@')[0];
    const firstTitle = `Lampu koridor mati ${suffix}`;
    const secondTitle = `Stopkontak rusak ${suffix}`;

    const first = await createReportViaApi(request, { title: firstTitle });
    const second = await createReportViaApi(request, { title: secondTitle });
    expect(first.status).toBe('PENDING');
    expect(second.status).toBe('PENDING');

    await login(page, 'admin@sifakti.test');
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText('Total laporan', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Laporan per status' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Laporan per kategori' }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Laporan', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/laporan$/);

    await page.getByLabel('Cari laporan').fill(firstTitle);
    await page.getByRole('button', { name: 'Terapkan', exact: true }).click();

    const firstRow = page.getByRole('row').filter({ hasText: firstTitle });
    await expect(firstRow).toBeVisible();
    await firstRow.getByRole('link', { name: 'Lihat detail' }).click();
    await expect(page).toHaveURL(new RegExp(`/laporan/${first.id}$`));
    await expect(page.locator('.badge[data-status="PENDING"]')).toBeVisible();

    const dialog = page.getByRole('dialog');

    await page.getByRole('button', { name: 'Verifikasi', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Catatan').fill('Data sesuai');
    await dialog.getByRole('button', { name: 'Verifikasi laporan' }).click();

    await expect(page.locator('.badge[data-status="VERIFIED"]')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Laporan berhasil diverifikasi.')).toBeVisible();
    await expect(page.getByText('Data sesuai')).toBeVisible();

    await page.getByRole('button', { name: 'Tugaskan petugas' }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Petugas')).toBeEnabled();
    await dialog.getByLabel('Petugas').selectOption({ label: 'Petugas Satu' });
    await dialog.getByRole('button', { name: 'Tugaskan', exact: true }).click();

    await expect(page.locator('.badge[data-status="ASSIGNED"]')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.detail-list')).toContainText('Petugas Satu');
    await expect(
      page.getByRole('button', { name: 'Verifikasi', exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Tolak', exact: true }),
    ).toHaveCount(0);

    await page.getByRole('link', { name: 'Laporan', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/laporan$/);
    await page.getByLabel('Cari laporan').fill(secondTitle);
    await page.getByRole('button', { name: 'Terapkan', exact: true }).click();

    const secondRow = page.getByRole('row').filter({ hasText: secondTitle });
    await expect(secondRow).toBeVisible();
    await secondRow.getByRole('link', { name: 'Lihat detail' }).click();
    await expect(page).toHaveURL(new RegExp(`/laporan/${second.id}$`));

    await page.getByRole('button', { name: 'Tolak', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Tolak laporan' }).click();
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText('Alasan penolakan minimal 10 karakter.'),
    ).toBeVisible();

    await dialog.getByLabel('Alasan penolakan').fill('Laporan duplikat');
    await dialog.getByRole('button', { name: 'Tolak laporan' }).click();

    await expect(page.locator('.badge[data-status="REJECTED"]')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Laporan duplikat')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Verifikasi', exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Tolak', exact: true }),
    ).toHaveCount(0);

    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
  });
});
