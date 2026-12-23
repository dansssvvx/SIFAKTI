import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { makeUser, TEST_PASSWORD } from './helpers/factories.js';
import { loginAs } from './helpers/auth.js';
import { apiClient, startTestServer } from './helpers/api.js';
import { updateUser } from '../src/modules/users/user.service.js';

describe('user management', () => {
  let server;
  let admin;
  let adminClient;

  beforeAll(async () => {
    server = await startTestServer();
  });

  beforeEach(async () => {
    await resetDatabase();
    adminClient = apiClient(server.baseUrl);
    admin = await loginAs(adminClient, { role: 'ADMIN', name: 'Admin Uji' });
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
  });

  it('forbids non-admin roles from all user management endpoints', async () => {
    const target = await makeUser();
    for (const role of ['STUDENT', 'OFFICER']) {
      const client = apiClient(server.baseUrl);
      await loginAs(client, { role });

      expect((await client.get('/api/users')).status).toBe(403);
      expect(
        (
          await client.post('/api/users', {
            name: 'Baru',
            email: `${role.toLowerCase()}-baru@example.com`,
            password: 'Password123!',
            role: 'STUDENT',
          })
        ).status,
      ).toBe(403);
      expect((await client.patch(`/api/users/${target.id}`, { name: 'Ubah' })).status).toBe(403);
      expect(
        (
          await client.post(`/api/users/${target.id}/reset-password`, {
            newPassword: 'PasswordBaru123!',
          })
        ).status,
      ).toBe(403);
    }
  });

  it('allows an admin to create an officer and rejects duplicate emails', async () => {
    const response = await adminClient.post('/api/users', {
      name: 'Petugas Baru',
      email: 'Petugas.Baru@example.com',
      password: 'Password123!',
      role: 'OFFICER',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: 'Petugas Baru',
      email: 'petugas.baru@example.com',
      role: 'OFFICER',
      isActive: true,
    });
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.tokenVersion).toBeUndefined();

    const duplicate = await adminClient.post('/api/users', {
      name: 'Duplikat',
      email: 'petugas.baru@example.com',
      password: 'Password123!',
      role: 'STUDENT',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('EMAIL_TAKEN');

    const invalidRole = await adminClient.post('/api/users', {
      name: 'Invalid',
      email: 'invalid-role@example.com',
      password: 'Password123!',
      role: 'SUPERADMIN',
    });
    expect(invalidRole.status).toBe(400);
    expect(invalidRole.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('lists users with filters, pagination, and no sensitive fields', async () => {
    const officerActive = await makeUser({ role: 'OFFICER', name: 'Petugas Alpha' });
    const officerInactive = await makeUser({
      role: 'OFFICER',
      isActive: false,
      name: 'Petugas Beta',
    });
    await makeUser({ role: 'STUDENT', name: 'Mahasiswa Gamma' });

    const officers = await adminClient.get('/api/users?role=OFFICER');
    expect(officers.status).toBe(200);
    expect(officers.body.data).toHaveLength(2);
    expect(officers.body.data.every((user) => user.role === 'OFFICER')).toBe(true);
    expect(officers.body.meta).toMatchObject({ page: 1, limit: 10, total: 2, totalPages: 1 });

    const inactive = await adminClient.get('/api/users?role=OFFICER&isActive=false');
    expect(inactive.body.data).toHaveLength(1);
    expect(inactive.body.data[0].id).toBe(officerInactive.id);

    const active = await adminClient.get('/api/users?role=OFFICER&isActive=true');
    expect(active.body.data).toHaveLength(1);
    expect(active.body.data[0].id).toBe(officerActive.id);

    const search = await adminClient.get('/api/users?q=Alpha');
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].name).toBe('Petugas Alpha');

    const page = await adminClient.get('/api/users?page=1&limit=2');
    expect(page.status).toBe(200);
    expect(page.body.data).toHaveLength(2);
    expect(page.body.meta).toMatchObject({ page: 1, limit: 2, total: 4, totalPages: 2 });

    for (const user of page.body.data) {
      expect(user).not.toHaveProperty('passwordHash');
      expect(user).not.toHaveProperty('tokenVersion');
    }
    expect(JSON.stringify(page.body)).not.toContain('passwordHash');
    expect(JSON.stringify(page.body)).not.toContain('tokenVersion');

    expect((await adminClient.get('/api/users?role=UNKNOWN')).status).toBe(400);
    expect((await adminClient.get('/api/users?limit=51')).status).toBe(400);
  });

  it('resets a password and invalidates old cookies and old passwords', async () => {
    const created = await adminClient.post('/api/users', {
      name: 'Reset Target',
      email: 'reset-target@example.com',
      password: 'OldPassword123!',
      role: 'STUDENT',
    });
    const targetId = created.body.user.id;
    const targetClient = apiClient(server.baseUrl);
    const oldLogin = await targetClient.post('/api/auth/login', {
      email: 'reset-target@example.com',
      password: 'OldPassword123!',
    });
    expect(oldLogin.status).toBe(200);

    const reset = await adminClient.post(`/api/users/${targetId}/reset-password`, {
      newPassword: 'NewPassword123!',
    });
    expect(reset.status).toBe(204);

    expect((await targetClient.get('/api/auth/me')).status).toBe(401);

    const oldPasswordLogin = await apiClient(server.baseUrl).post('/api/auth/login', {
      email: 'reset-target@example.com',
      password: 'OldPassword123!',
    });
    expect(oldPasswordLogin.status).toBe(401);
    expect(oldPasswordLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    const freshClient = apiClient(server.baseUrl);
    const newPasswordLogin = await freshClient.post('/api/auth/login', {
      email: 'reset-target@example.com',
      password: 'NewPassword123!',
    });
    expect(newPasswordLogin.status).toBe(200);
  });

  it('deactivates a user, keeps old cookies invalid after reactivation, and allows fresh login', async () => {
    const target = await makeUser({ name: 'Target Nonaktif' });
    const targetClient = apiClient(server.baseUrl);
    await targetClient.post('/api/auth/login', { email: target.email, password: TEST_PASSWORD });

    const deactivate = await adminClient.patch(`/api/users/${target.id}`, { isActive: false });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.user.isActive).toBe(false);
    expect((await targetClient.get('/api/auth/me')).status).toBe(401);

    const reactivate = await adminClient.patch(`/api/users/${target.id}`, { isActive: true });
    expect(reactivate.status).toBe(200);
    expect(reactivate.body.user.isActive).toBe(true);
    expect((await targetClient.get('/api/auth/me')).status).toBe(401);

    const freshClient = apiClient(server.baseUrl);
    const freshLogin = await freshClient.post('/api/auth/login', {
      email: target.email,
      password: TEST_PASSWORD,
    });
    expect(freshLogin.status).toBe(200);
    expect((await freshClient.get('/api/auth/me')).status).toBe(200);
  });

  it('prevents an admin from deactivating themselves', async () => {
    const response = await adminClient.patch(`/api/users/${admin.id}`, { isActive: false });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SELF_DEACTIVATION');
  });

  it('keeps one active admin when two admins deactivate each other concurrently', async () => {
    const secondAdmin = await makeUser({ role: 'ADMIN', name: 'Admin Kedua' });

    const results = await Promise.allSettled([
      updateUser({ actorId: admin.id, userId: secondAdmin.id, body: { isActive: false } }),
      updateUser({ actorId: secondAdmin.id, userId: admin.id, body: { isActive: false } }),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toMatchObject({ status: 409, code: 'LAST_ADMIN' });
    expect(await prisma.user.count({ where: { role: 'ADMIN', isActive: true } })).toBe(1);
  });

  it('updates only name and isActive, ignoring forbidden fields when an allowed field is present', async () => {
    const target = await makeUser({ name: 'Nama Lama', role: 'STUDENT' });

    const updated = await adminClient.patch(`/api/users/${target.id}`, {
      name: 'Nama Baru',
      role: 'ADMIN',
      email: 'diganti@example.com',
    });
    expect(updated.status).toBe(200);
    expect(updated.body.user).toMatchObject({
      id: target.id,
      name: 'Nama Baru',
      role: 'STUDENT',
      email: target.email,
    });

    const onlyForbidden = await adminClient.patch(`/api/users/${target.id}`, {
      role: 'ADMIN',
      email: 'diganti@example.com',
    });
    expect(onlyForbidden.status).toBe(400);
    expect(onlyForbidden.body.error.code).toBe('VALIDATION_ERROR');

    const empty = await adminClient.patch(`/api/users/${target.id}`, {});
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');

    const unknown = await adminClient.patch('/api/users/9999999', { name: 'Tidak Ada' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');
  });
});
