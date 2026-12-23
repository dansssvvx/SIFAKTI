import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { makeLocation } from './helpers/factories.js';
import { loginAs } from './helpers/auth.js';
import { apiClient, startTestServer } from './helpers/api.js';

describe('locations master data', () => {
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
    expect((await anonymous.get('/api/locations')).status).toBe(401);

    for (const role of ['STUDENT', 'OFFICER', 'ADMIN']) {
      const client = apiClient(server.baseUrl);
      await loginAs(client, { role });
      const response = await client.get('/api/locations');
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.data)).toBe(true);
    }
  });

  it('forbids non-admin roles from creating, updating, and deleting', async () => {
    const target = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });
    for (const role of ['STUDENT', 'OFFICER']) {
      const client = apiClient(server.baseUrl);
      await loginAs(client, { role });

      expect(
        (
          await client.post('/api/locations', {
            name: `Ruang Baru ${role}`,
            building: 'Gedung A',
          })
        ).status,
      ).toBe(403);
      expect((await client.patch(`/api/locations/${target.id}`, { name: 'Ubah' })).status).toBe(403);
      expect((await client.delete(`/api/locations/${target.id}`)).status).toBe(403);
    }
  });

  it('creates a location with trimmed fields, ignores unknown fields, and validates input', async () => {
    const response = await adminClient.post('/api/locations', {
      name: '  Lab Jaringan  ',
      building: '  Gedung A  ',
      floor: '  2  ',
      description: '  Lab komputer jaringan  ',
      id: 999,
      isActive: false,
    });

    expect(response.status).toBe(201);
    expect(response.body.location).toMatchObject({
      name: 'Lab Jaringan',
      building: 'Gedung A',
      floor: '2',
      description: 'Lab komputer jaringan',
      isActive: true,
    });
    expect(response.body.location.id).not.toBe(999);

    const optional = await adminClient.post('/api/locations', {
      name: 'Aula',
      building: 'Gedung C',
      floor: '   ',
      description: '',
    });
    expect(optional.status).toBe(201);
    expect(optional.body.location.floor).toBeNull();
    expect(optional.body.location.description).toBeNull();

    for (const body of [
      { building: 'Gedung A' },
      { name: 'Ruang' },
      { name: 'R', building: 'Gedung A' },
      { name: 'Ruang', building: 'G' },
      { name: 'Ruang', building: 'Gedung A', floor: 'x'.repeat(21) },
      { name: 'Ruang', building: 'Gedung A', description: 'x'.repeat(256) },
    ]) {
      const invalid = await adminClient.post('/api/locations', body);
      expect(invalid.status).toBe(400);
      expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects duplicate building and name pairs but allows the same name in another building', async () => {
    await adminClient.post('/api/locations', { name: 'Ruang Rapat', building: 'Gedung A' });

    const duplicate = await adminClient.post('/api/locations', {
      name: 'ruang rapat',
      building: 'GEDUNG A',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('LOCATION_EXISTS');

    const otherBuilding = await adminClient.post('/api/locations', {
      name: 'Ruang Rapat',
      building: 'Gedung B',
    });
    expect(otherBuilding.status).toBe(201);
  });

  it('lists locations including inactive rows ordered by building then name', async () => {
    await makeLocation({ name: 'Ruang B201', building: 'Gedung B' });
    const inactive = await makeLocation({ name: 'Aula', building: 'Gedung C' });
    await prisma.location.update({ where: { id: inactive.id }, data: { isActive: false } });
    await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });

    const response = await adminClient.get('/api/locations');

    expect(response.status).toBe(200);
    expect(
      response.body.data.map((location) => `${location.building}/${location.name}`),
    ).toEqual(['Gedung A/Ruang A101', 'Gedung B/Ruang B201', 'Gedung C/Aula']);
    expect(response.body.data.find((location) => location.name === 'Aula').isActive).toBe(false);
  });

  it('updates and reactivates locations, rejects duplicates, and handles missing rows', async () => {
    const location = await makeLocation({ name: 'Ruang Lama', building: 'Gedung A' });
    await prisma.location.update({ where: { id: location.id }, data: { isActive: false } });
    await makeLocation({ name: 'Ruang Ada', building: 'Gedung B' });

    const updated = await adminClient.patch(`/api/locations/${location.id}`, {
      name: 'Ruang Baru',
      building: 'Gedung B',
      floor: '3',
      isActive: true,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.location).toMatchObject({
      id: location.id,
      name: 'Ruang Baru',
      building: 'Gedung B',
      floor: '3',
      isActive: true,
    });

    const duplicate = await adminClient.patch(`/api/locations/${location.id}`, {
      name: 'ruang ada',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('LOCATION_EXISTS');

    const unknown = await adminClient.patch('/api/locations/999999', { name: 'Tidak Ada' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');

    const empty = await adminClient.patch(`/api/locations/${location.id}`, {});
    expect(empty.status).toBe(400);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('soft-deletes locations idempotently', async () => {
    const location = await makeLocation({ name: 'Ruang Hapus', building: 'Gedung A' });

    const first = await adminClient.delete(`/api/locations/${location.id}`);
    expect(first.status).toBe(204);

    const stored = await prisma.location.findUnique({ where: { id: location.id } });
    expect(stored).not.toBeNull();
    expect(stored.isActive).toBe(false);

    const second = await adminClient.delete(`/api/locations/${location.id}`);
    expect(second.status).toBe(204);

    const unknown = await adminClient.delete('/api/locations/999999');
    expect(unknown.status).toBe(404);
  });
});
