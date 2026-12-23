import { expect, test } from '@playwright/test';
import { login, logout, uniqueEmail } from './helpers.js';

test.describe('authentication', () => {
  test('registers a new student, lands on the student home, blocks admin route, and logs out', async ({
    page,
  }) => {
    const email = uniqueEmail('registrasi');
    const name = 'Mahasiswa Uji';

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill(name);
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Password123!');
    await page.getByRole('button', { name: 'Daftar', exact: true }).click();

    await expect(page).toHaveURL(/\/mahasiswa$/);
    await expect(page.getByRole('heading', { name: `Halo, ${name}` })).toBeVisible();

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/mahasiswa$/);

    await logout(page);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('logs each seeded role into its own home', async ({ page }) => {
    await login(page, 'mahasiswa1@sifakti.test');
    await expect(page).toHaveURL(/\/mahasiswa$/);
    await logout(page);

    await login(page, 'petugas1@sifakti.test');
    await expect(page).toHaveURL(/\/petugas$/);
    await logout(page);

    await login(page, 'admin@sifakti.test');
    await expect(page).toHaveURL(/\/admin$/);
  });

  test('shows an error alert for a wrong password and stays on login', async ({ page }) => {
    await login(page, 'mahasiswa1@sifakti.test', 'SalahPassword123!');

    await expect(page.getByRole('alert')).toContainText('Email atau password salah');
    await expect(page).toHaveURL(/\/login$/);
  });
});
