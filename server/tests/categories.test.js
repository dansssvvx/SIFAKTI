import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { makeCategory } from './helpers/factories.js';
import { loginAs } from './helpers/auth.js';
import { apiClient, startTestServer } from './helpers/api.js';

describe('categories master data', () => {
  let server;
  let adminClient;

  beforeAll(async () => {
    server = await startTestServer();
  });

  beforeEach(async () => {
    await resetDatabase();
    adminClient = apiClient(server.baseUrl);
    await loginAs(adminClient, { role: 'ADMIN' });
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
  });

  it('requires authentication and lets every role read', async () => {
    const anonymous = apiClient(server.baseUrl);
    expect((await anonymous.get('/api/categories')).status).toBe(401);

    for (const role of ['STUDENT', 'OFFICER', 'ADMIN']) {
      const client = apiClient(server.baseUrl);
      await loginAs(client, { role });
      const response = await client.get('/api/categories');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.data)).toBe(true);
    }
  });

  it('forbids non-admin roles from creating, updating, and deleting', async () => {
    const target = await makeCategory({ name: 'Listrik' });
    for (const role of ['STUDENT', 'OFFICER']) {
      const client = apiClient(server.baseUrl);
      await loginAs(client, { role });

      expect((await client.post('/api/categories', { name: `Baru ${role}` })).status).toBe(403);
      expect((await client.patch(`/api/categories/${target.id}`, { name: 'Ubah' })).status).toBe(403);
      expect((await client.delete(`/api/categories/${target.id}`)).status).toBe(403);
    }
  });

  it('creates a trimmed category, ignores unknown fields, and validates input', async () => {
    const response = await adminClient.post('/api/categories', {
      name: '  Listrik  ',
      description: '  Instalasi listrik  ',
      id: 999,
      isActive: false,
      createdAt: '2000-01-01T00:00:00.000Z',
    });

    expect(response.status).toBe(201);
    expect(response.body.category).toMatchObject({
      name: 'Listrik',
      description: 'Instalasi listrik',
      isActive: true,
    });
    expect(response.body.category.id).not.toBe(999);
    expect(response.body.category.createdAt).not.toBe('2000-01-01T00:00:00.000Z');

    for (const body of [
      {},
      { name: 'A' },
      { name: 'Nama', description: 'x'.repeat(256) },
    ]) {
      const invalid = await adminClient.post('/api/categories', body);
      expect(invalid.status).toBe(400);
      expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects duplicate names case-insensitively', async () => {
    await adminClient.post('/api/categories', { name: 'Perabot' });

    const duplicate = await adminClient.post('/api/categories', { name: 'PERABOT' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CATEGORY_NAME_TAKEN');
  });

  it('lists categories ordered by name including inactive rows', async () => {
    await makeCategory({ name: 'Struktur Bangunan' });
    const inactive = await makeCategory({ name: 'Pendingin Ruangan' });
    await prisma.category.update({ where: { id: inactive.id }, data: { isActive: false } });
    await makeCategory({ name: 'Elektronik' });

    const response = await adminClient.get('/api/categories');

    expect(response.status).toBe(200);
    expect(response.body.data.map((category) => category.name)).toEqual([
      'Elektronik',
      'Pendingin Ruangan',
      'Struktur Bangunan',
    ]);
    expect(response.body.data.find((category) => category.name === 'Pendingin Ruangan').isActive).toBe(
      false,
    );
  });

  it('updates and reactivates categories, rejects duplicates, and handles missing rows', async () => {
    const category = await makeCategory({ name: 'Lama' });
    await prisma.category.update({ where: { id: category.id }, data: { isActive: false } });
    await makeCategory({ name: 'Sudah Ada' });

    const updated = await adminClient.patch(`/api/categories/${category.id}`, {
      name: 'Nama Baru',
      description: 'Deskripsi baru',
      isActive: true,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.category).toMatchObject({
      id: category.id,
      name: 'Nama Baru',
      description: 'Deskripsi baru',
      isActive: true,
    });

    const duplicate = await adminClient.patch(`/api/categories/${category.id}`, {
      name: 'sudah ada',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CATEGORY_NAME_TAKEN');

    const unknown = await adminClient.patch('/api/categories/999999', { name: 'Tidak Ada' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');

    const empty = await adminClient.patch(`/api/categories/${category.id}`, {});
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('soft-deletes categories idempotently', async () => {
    const category = await makeCategory({ name: 'Kebersihan' });

    const first = await adminClient.delete(`/api/categories/${category.id}`);
    expect(first.status).toBe(204);

    const stored = await prisma.category.findUnique({ where: { id: category.id } });
    expect(stored).not.toBeNull();
    expect(stored.isActive).toBe(false);

    const second = await adminClient.delete(`/api/categories/${category.id}`);
    expect(second.status).toBe(204);

    const unknown = await adminClient.delete('/api/categories/999999');
    expect(unknown.status).toBe(404);
  });
});
