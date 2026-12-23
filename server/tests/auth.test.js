import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { makeUser, TEST_PASSWORD } from './helpers/factories.js';
import { apiClient, startTestServer } from './helpers/api.js';

describe('authentication', () => {
  let server;
  let client;

  beforeAll(async () => {
    server = await startTestServer();
    client = apiClient(server.baseUrl);
  });

  beforeEach(async () => {
    await resetDatabase();
    client = apiClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
  });

  it('registers a student and ignores a requested admin role', async () => {
    const response = await client.post('/api/auth/register', {
      name: 'Mahasiswa Baru',
      email: 'BARU@Example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: 'Mahasiswa Baru',
      email: 'baru@example.com',
      role: 'STUDENT',
      isActive: true,
    });
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.id).toEqual(expect.any(Number));
    expect(client.getCookie('sifakti_token')).toBeUndefined();
  });

  it('rejects duplicate emails differing only by case', async () => {
    await client.post('/api/auth/register', {
      name: 'Pertama',
      email: 'Duplikat@Example.com',
      password: 'Password123!',
    });
    const response = await client.post('/api/auth/register', {
      name: 'Kedua',
      email: 'duplikat@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it.each([
    ['invalid email', { name: 'Nama', email: 'not-an-email', password: 'Password123!' }],
    ['missing name', { email: 'nama@example.com', password: 'Password123!' }],
    ['short password', { name: 'Nama', email: 'pendek@example.com', password: '1234567' }],
    ['password over 72 bytes', { name: 'Nama', email: 'panjang@example.com', password: 'a'.repeat(73) }],
  ])('rejects registration with %s', async (_label, body) => {
    const response = await client.post('/api/auth/register', body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects wrong passwords and inactive users with INVALID_CREDENTIALS', async () => {
    const active = await makeUser();
    const inactive = await makeUser({ isActive: false });

    const wrong = await client.post('/api/auth/login', {
      email: active.email,
      password: 'WrongPassword123!',
    });
    const blocked = await client.post('/api/auth/login', {
      email: inactive.email,
      password: TEST_PASSWORD,
    });
    const missing = await client.post('/api/auth/login', {
      email: 'tidak-ada@example.com',
      password: TEST_PASSWORD,
    });

    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(blocked.status).toBe(401);
    expect(blocked.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs in with an httpOnly lax cookie and returns the current user', async () => {
    const user = await makeUser({ role: 'OFFICER' });

    const login = await client.post('/api/auth/login', {
      email: user.email,
      password: TEST_PASSWORD,
    });

    expect(login.status).toBe(200);
    expect(login.body.user).toMatchObject({ id: user.id, email: user.email, role: 'OFFICER' });
    expect(login.body.user.passwordHash).toBeUndefined();
    const rawCookie = login.headers.getSetCookie().find((value) => value.startsWith('sifakti_token='));
    expect(rawCookie).toBeDefined();
    expect(rawCookie).toContain('HttpOnly');
    expect(rawCookie).toContain('SameSite=Lax');
    expect(rawCookie).toContain('Path=/');

    const me = await client.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ id: user.id, email: user.email, role: 'OFFICER' });
  });

  it('returns UNAUTHENTICATED from /auth/me without a cookie', async () => {
    const response = await client.get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('clears the cookie on logout and invalidates old tokens', async () => {
    const user = await makeUser();
    await client.post('/api/auth/login', { email: user.email, password: TEST_PASSWORD });
    const oldToken = client.getCookie('sifakti_token');
    expect(oldToken).toBeTruthy();

    const logout = await client.post('/api/auth/logout');

    expect(logout.status).toBe(204);
    expect(client.getCookie('sifakti_token')).toBeUndefined();

    const staleClient = apiClient(server.baseUrl);
    staleClient.setCookie('sifakti_token', oldToken);
    const me = await staleClient.get('/api/auth/me');
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects mutations from a disallowed Origin and allows the configured Origin', async () => {
    const evil = await client.post(
      '/api/auth/register',
      { name: 'Evil', email: 'evil@example.com', password: 'Password123!' },
      { headers: { Origin: 'http://evil.example' } },
    );
    expect(evil.status).toBe(403);
    expect(evil.body.error.code).toBe('FORBIDDEN');

    const allowed = await client.post(
      '/api/auth/register',
      { name: 'Allowed', email: 'allowed@example.com', password: 'Password123!' },
      { headers: { Origin: 'http://localhost:5173' } },
    );
    expect(allowed.status).toBe(201);
  });

  it('skips the login rate limiter in the test environment', async () => {
    const user = await makeUser();
    for (let attempt = 0; attempt < 21; attempt += 1) {
      const response = await client.post('/api/auth/login', {
        email: user.email,
        password: 'WrongPassword123!',
      });
      expect(response.status).toBe(401);
    }
  });
});
