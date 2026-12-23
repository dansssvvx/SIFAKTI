import { expect, test } from '@playwright/test';
import { login, logout, uniqueEmail } from './helpers.js';

test.describe('admin master data management', () => {
  test('manages categories, locations, and users and reflects category status in the report form', async ({
    page,
  }) => {
    const suffix = uniqueEmail('master').split('@')[0];
    const categoryName = `Kategori Uji ${suffix}`;
    const renamedCategory = `Kategori Ubah ${suffix}`;
    const locationName = `Ruang Uji ${suffix}`;
    const building = `Gedung Uji ${suffix}`;
    const officerEmail = uniqueEmail('petugas');
    const officerName = 'Petugas Uji';
    const renamedOfficer = 'Petugas Uji Diubah';
    const initialPassword = 'PetugasBaru123!';
    const resetPassword = 'PetugasReset456!';
    const dialog = page.getByRole('dialog');

    await login(page, 'admin@sifakti.test');
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole('link', { name: 'Kategori', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/kategori$/);

    await page.getByRole('button', { name: 'Tambah kategori' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nama', { exact: true }).fill(categoryName);
    await dialog.getByLabel('Deskripsi', { exact: true }).fill('Kategori pengujian master data');
    await dialog.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('alert')).toContainText(
      `Kategori ${categoryName} berhasil ditambahkan.`,
    );

    let categoryRow = page.getByRole('row').filter({ hasText: categoryName });
    await expect(categoryRow).toBeVisible();
    await expect(categoryRow.getByText('Aktif', { exact: true })).toBeVisible();

    await categoryRow.getByRole('button', { name: 'Ubah', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nama', { exact: true }).fill(renamedCategory);
    await dialog.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(dialog).toBeHidden();

    categoryRow = page.getByRole('row').filter({ hasText: renamedCategory });
    await expect(categoryRow).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: categoryName })).toHaveCount(0);

    await categoryRow.getByRole('button', { name: 'Nonaktifkan', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Nonaktifkan', exact: true }).click();
    await expect(dialog).toBeHidden();

    categoryRow = page.getByRole('row').filter({ hasText: renamedCategory });
    await expect(categoryRow).toBeVisible();
    await expect(categoryRow.getByText('Nonaktif', { exact: true })).toBeVisible();

    await logout(page);
    await expect(page).toHaveURL(/\/login$/);

    await login(page, 'mahasiswa1@sifakti.test');
    await expect(page).toHaveURL(/\/mahasiswa$/);
    await page.getByRole('link', { name: 'Buat laporan' }).click();
    await expect(page).toHaveURL(/\/mahasiswa\/laporan\/baru$/);
    const categorySelect = page.getByLabel('Kategori', { exact: true });
    await expect(categorySelect.locator('option', { hasText: 'Listrik' })).toHaveCount(1);
    await expect(categorySelect.locator('option', { hasText: renamedCategory })).toHaveCount(0);
    await logout(page);

    await login(page, 'admin@sifakti.test');
    await page.goto('/admin/kategori');
    categoryRow = page.getByRole('row').filter({ hasText: renamedCategory });
    await expect(categoryRow).toBeVisible();
    await categoryRow.getByRole('button', { name: 'Aktifkan', exact: true }).click();
    await expect(categoryRow.getByText('Aktif', { exact: true })).toBeVisible();
    await logout(page);

    await login(page, 'mahasiswa1@sifakti.test');
    await page.getByRole('link', { name: 'Buat laporan' }).click();
    await expect(page).toHaveURL(/\/mahasiswa\/laporan\/baru$/);
    await expect(categorySelect.locator('option', { hasText: 'Listrik' })).toHaveCount(1);
    await expect(categorySelect.locator('option', { hasText: renamedCategory })).toHaveCount(1);
    await logout(page);

    await login(page, 'admin@sifakti.test');
    await page.getByRole('link', { name: 'Lokasi', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/lokasi$/);

    await page.getByRole('button', { name: 'Tambah lokasi' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nama', { exact: true }).fill(locationName);
    await dialog.getByLabel('Gedung', { exact: true }).fill(building);
    await dialog.getByLabel('Lantai', { exact: true }).fill('3');
    await dialog
      .getByLabel('Deskripsi', { exact: true })
      .fill('Lokasi pengujian master data');
    await dialog.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('alert')).toContainText(
      `Lokasi ${locationName} berhasil ditambahkan.`,
    );

    const locationRow = page.getByRole('row').filter({ hasText: locationName });
    await expect(locationRow).toBeVisible();
    await expect(locationRow).toContainText(building);
    await expect(locationRow).toContainText('Lokasi pengujian master data');
    await expect(locationRow.getByText('Aktif', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Tambah lokasi' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nama', { exact: true }).fill(locationName);
    await dialog.getByLabel('Gedung', { exact: true }).fill(building);
    await dialog.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('alert')).toContainText(
      'Lokasi pada gedung tersebut sudah terdaftar',
    );
    await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
    await expect(dialog).toBeHidden();

    await locationRow.getByRole('button', { name: 'Nonaktifkan', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Nonaktifkan', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(locationRow.getByText('Nonaktif', { exact: true })).toBeVisible();

    await locationRow.getByRole('button', { name: 'Aktifkan', exact: true }).click();
    await expect(locationRow.getByText('Aktif', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Pengguna', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/pengguna$/);

    await page.getByRole('button', { name: 'Tambah pengguna' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nama', { exact: true }).fill(officerName);
    await dialog.getByLabel('Email', { exact: true }).fill(officerEmail);
    await dialog.getByLabel('Password', { exact: true }).fill(initialPassword);
    await dialog.getByLabel('Role', { exact: true }).selectOption('OFFICER');
    await dialog.getByRole('button', { name: 'Tambah pengguna' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('alert')).toContainText(
      `Pengguna ${officerName} berhasil ditambahkan.`,
    );

    await page.getByLabel('Cari pengguna', { exact: true }).fill(officerEmail);
    await page.getByRole('button', { name: 'Terapkan', exact: true }).click();
    let userRow = page.getByRole('row').filter({ hasText: officerEmail });
    await expect(userRow).toBeVisible();
    await expect(userRow).toContainText(officerName);
    await expect(userRow).toContainText('Petugas');
    await expect(userRow.getByText('Aktif', { exact: true })).toBeVisible();

    await userRow.getByRole('button', { name: 'Ubah', exact: true }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Email')).toHaveCount(0);
    await expect(dialog.getByLabel('Role')).toHaveCount(0);
    await dialog.getByLabel('Nama', { exact: true }).fill(renamedOfficer);
    await dialog.getByRole('button', { name: 'Simpan perubahan', exact: true }).click();
    await expect(dialog).toBeHidden();

    userRow = page.getByRole('row').filter({ hasText: officerEmail });
    await expect(userRow).toContainText(renamedOfficer);

    await userRow.getByRole('button', { name: 'Reset password', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Password baru', { exact: true }).fill(resetPassword);
    await dialog
      .getByLabel('Konfirmasi password baru', { exact: true })
      .fill(resetPassword);
    await dialog.getByRole('button', { name: 'Reset password', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('alert')).toContainText(
      `Password ${renamedOfficer} berhasil direset.`,
    );

    await userRow.getByRole('button', { name: 'Nonaktifkan', exact: true }).click();
    await expect(userRow.getByText('Nonaktif', { exact: true })).toBeVisible();
    await userRow.getByRole('button', { name: 'Aktifkan', exact: true }).click();
    await expect(userRow.getByText('Aktif', { exact: true })).toBeVisible();

    await page.getByLabel('Cari pengguna', { exact: true }).fill('admin@sifakti.test');
    await page.getByRole('button', { name: 'Terapkan', exact: true }).click();
    const adminRow = page.getByRole('row').filter({ hasText: 'admin@sifakti.test' });
    await expect(adminRow).toBeVisible();
    await expect(
      adminRow.getByRole('button', { name: 'Nonaktifkan', exact: true }),
    ).toBeDisabled();

    await logout(page);
    await expect(page).toHaveURL(/\/login$/);

    await login(page, officerEmail, resetPassword);
    await expect(page).toHaveURL(/\/petugas$/);
    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
  });
});
