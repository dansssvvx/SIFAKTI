export const TEST_PASSWORD = 'Password123!';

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
