import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { TEST_PASSWORD, makeCategory, makeLocation, makeUser } from './helpers/factories.js';
import { loginAs } from './helpers/auth.js';
import { apiClient, startTestServer } from './helpers/api.js';
import { createReport } from './helpers/reports.js';

async function clearDir(dir) {
  for (const entry of await fs.readdir(dir)) {
    await fs.unlink(path.join(dir, entry));
  }
}

async function signIn(server, user) {
  const client = apiClient(server.baseUrl);
  const response = await client.post('/api/auth/login', {
    email: user.email,
    password: TEST_PASSWORD,
  });
  expect(response.status).toBe(200);
  return client;
}

async function seedReport({
  reporterId,
  categoryId,
  locationId,
  status = 'PENDING',
  title = 'Judul laporan uji',
  description = 'Deskripsi laporan uji yang cukup panjang.',
  createdAt = '2026-01-01T00:00:00.000Z',
  officerId,
  assignedById,
}) {
  return prisma.report.create({
    data: {
      title,
      description,
      status,
      reporterId,
      categoryId,
      locationId,
      createdAt: new Date(createdAt),
      ...(officerId ? { assignment: { create: { officerId, assignedById } } } : {}),
    },
    select: { id: true },
  });
}

describe('scoped report list and edit', () => {
  let server;
  let uploadDir;

  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-list-'));
    server = await startTestServer({ uploadDir });
  });

  beforeEach(async () => {
    await resetDatabase();
    await clearDir(uploadDir);
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
    await fs.rm(uploadDir, { recursive: true, force: true });
  });

  it('scopes lists and totals to the caller role and sorts newest first', async () => {
    const studentA = await makeUser({ role: 'STUDENT', name: 'Mahasiswa A' });
    const studentB = await makeUser({ role: 'STUDENT', name: 'Mahasiswa B' });
    const officer1 = await makeUser({ role: 'OFFICER', name: 'Petugas 1' });
    const officer2 = await makeUser({ role: 'OFFICER', name: 'Petugas 2' });
    const admin = await makeUser({ role: 'ADMIN', name: 'Admin' });
    const c1 = await makeCategory({ name: 'Kategori 1' });
    const l1 = await makeLocation({ name: 'Lokasi 1', building: 'Gedung A' });

    const r1 = await seedReport({
      reporterId: studentA.id,
      categoryId: c1.id,
      locationId: l1.id,
      status: 'PENDING',
      title: 'Laporan A satu',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    const r2 = await seedReport({
      reporterId: studentA.id,
      categoryId: c1.id,
      locationId: l1.id,
      status: 'VERIFIED',
      title: 'Laporan A dua',
      createdAt: '2026-01-03T00:00:00.000Z',
    });
    const r3 = await seedReport({
      reporterId: studentA.id,
      categoryId: c1.id,
      locationId: l1.id,
      status: 'ASSIGNED',
      title: 'Laporan A tiga',
      createdAt: '2026-01-02T00:00:00.000Z',
      officerId: officer1.id,
      assignedById: admin.id,
    });
    const r4 = await seedReport({
      reporterId: studentB.id,
      categoryId: c1.id,
      locationId: l1.id,
      status: 'PENDING',
      title: 'Laporan B satu',
      createdAt: '2026-01-04T00:00:00.000Z',
      officerId: officer2.id,
      assignedById: admin.id,
    });
    const r5 = await seedReport({
      reporterId: studentB.id,
      categoryId: c1.id,
      locationId: l1.id,
      status: 'COMPLETED',
      title: 'Laporan B dua',
      createdAt: '2026-01-05T00:00:00.000Z',
    });

    const clientA = await signIn(server, studentA);
    const listA = await clientA.get('/api/reports');
    expect(listA.status).toBe(200);
    expect(listA.body.data.map((report) => report.id)).toEqual([r2.id, r3.id, r1.id]);
    expect(listA.body.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    const firstA = listA.body.data[0];
    expect(firstA).toMatchObject({
      id: r2.id,
      title: 'Laporan A dua',
      status: 'VERIFIED',
      reporter: { id: studentA.id, name: 'Mahasiswa A' },
      category: { id: c1.id, name: 'Kategori 1', isActive: true },
      location: { id: l1.id, name: 'Lokasi 1', building: 'Gedung A', isActive: true },
      assignment: null,
    });
    expect(firstA.createdAt).toEqual(expect.any(String));
    expect(firstA.updatedAt).toEqual(expect.any(String));
    expect(JSON.stringify(listA.body)).not.toContain('passwordHash');
    expect(JSON.stringify(listA.body)).not.toContain('tokenVersion');
    expect(JSON.stringify(listA.body)).not.toContain('storedName');

    const listB = await (await signIn(server, studentB)).get('/api/reports');
    expect(listB.body.data.map((report) => report.id)).toEqual([r5.id, r4.id]);
    expect(listB.body.meta.total).toBe(2);

    const listOfficer1 = await (await signIn(server, officer1)).get('/api/reports');
    expect(listOfficer1.body.data.map((report) => report.id)).toEqual([r3.id]);
    expect(listOfficer1.body.meta.total).toBe(1);
    expect(listOfficer1.body.data[0].assignment).toMatchObject({
      officer: { id: officer1.id, name: 'Petugas 1' },
    });

    const listOfficer2 = await (await signIn(server, officer2)).get('/api/reports');
    expect(listOfficer2.body.data.map((report) => report.id)).toEqual([r4.id]);

    const listAdmin = await (await signIn(server, admin)).get('/api/reports');
    expect(listAdmin.body.data.map((report) => report.id)).toEqual([
      r5.id,
      r4.id,
      r2.id,
      r3.id,
      r1.id,
    ]);
    expect(listAdmin.body.meta).toEqual({ page: 1, limit: 10, total: 5, totalPages: 1 });
  });

  it('combines filters and validates list query parameters and pagination', async () => {
    const studentA = await makeUser({ role: 'STUDENT' });
    const studentB = await makeUser({ role: 'STUDENT' });
    const admin = await makeUser({ role: 'ADMIN' });
    const c1 = await makeCategory({ name: 'Listrik' });
    const c2 = await makeCategory({ name: 'Struktur Bangunan' });
    const l1 = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });
    const l2 = await makeLocation({ name: 'Ruang B201', building: 'Gedung B' });

    const matching = await seedReport({
      reporterId: studentA.id,
      categoryId: c1.id,
      locationId: l1.id,
      status: 'PENDING',
      title: 'Lampu mati koridor',
      description: 'Lampu mati di koridor lantai dua.',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    await seedReport({
      reporterId: studentA.id,
      categoryId: c1.id,
      locationId: l2.id,
      status: 'VERIFIED',
      title: 'Bocor atap',
      description: 'Atap bocor saat hujan deras.',
      createdAt: '2026-01-03T00:00:00.000Z',
    });
    await seedReport({
      reporterId: studentA.id,
      categoryId: c2.id,
      locationId: l1.id,
      status: 'PENDING',
      title: 'Lampu mati aula',
      description: 'Lampu aula mati total.',
      createdAt: '2026-01-02T00:00:00.000Z',
    });
    await seedReport({
      reporterId: studentB.id,
      categoryId: c1.id,
      locationId: l1.id,
      status: 'PENDING',
      title: 'Jendela pecah',
      description: 'Jendela kelas pecah kena bola.',
      createdAt: '2026-01-04T00:00:00.000Z',
    });
    await seedReport({
      reporterId: studentB.id,
      categoryId: c2.id,
      locationId: l2.id,
      status: 'COMPLETED',
      title: 'Pintu rusak',
      description: 'Pintu toilet rusak parah.',
      createdAt: '2026-01-05T00:00:00.000Z',
    });

    const adminClient = await signIn(server, admin);

    const combined = await adminClient.get(
      `/api/reports?status=PENDING&categoryId=${c1.id}&locationId=${l1.id}&q=Lampu`,
    );
    expect(combined.status).toBe(200);
    expect(combined.body.data.map((report) => report.id)).toEqual([matching.id]);
    expect(combined.body.meta.total).toBe(1);

    const descriptionMatch = await adminClient.get('/api/reports?q=hujan');
    expect(descriptionMatch.body.data.map((report) => report.title)).toEqual(['Bocor atap']);

    const caseInsensitive = await adminClient.get('/api/reports?q=lampu');
    expect(caseInsensitive.body.data).toHaveLength(2);

    const page1 = await adminClient.get('/api/reports?page=1&limit=2');
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });

    const page3 = await adminClient.get('/api/reports?page=3&limit=2');
    expect(page3.body.data).toHaveLength(1);
    expect(page3.body.data[0].title).toBe('Lampu mati koridor');

    for (const query of [
      'status=UNKNOWN',
      'categoryId=abc',
      'categoryId=0',
      'locationId=abc',
      'locationId=-1',
      'page=0',
      'page=abc',
      'limit=0',
      'limit=-1',
      'limit=51',
      'limit=abc',
    ]) {
      const response = await adminClient.get(`/api/reports?${query}`);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }

    expect((await apiClient(server.baseUrl).get('/api/reports')).status).toBe(401);
  });

  it('lets only the owner edit metadata while PENDING and returns updated detail', async () => {
    const owner = await makeUser({ role: 'STUDENT', name: 'Pemilik' });
    const ownerClient = await signIn(server, owner);
    const c1 = await makeCategory({ name: 'Listrik' });
    const c2 = await makeCategory({ name: 'Perabot' });
    const l1 = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });
    const l2 = await makeLocation({ name: 'Ruang B201', building: 'Gedung B' });
    const created = await createReport(ownerClient, {
      categoryId: c1.id,
      locationId: l1.id,
      title: 'Judul awal laporan',
      description: 'Deskripsi awal laporan yang cukup panjang.',
    });
    expect(created.status).toBe(201);
    const reportId = created.body.report.id;
    const originalAttachmentId = created.body.report.updates[0].attachments[0].id;

    const updated = await ownerClient.patch(`/api/reports/${reportId}`, {
      title: 'Judul laporan diperbarui',
      description: 'Deskripsi laporan yang sudah diperbarui.',
      categoryId: c2.id,
      locationId: l2.id,
      photos: [],
    });
    expect(updated.status).toBe(200);
    expect(updated.body.report).toMatchObject({
      id: reportId,
      title: 'Judul laporan diperbarui',
      description: 'Deskripsi laporan yang sudah diperbarui.',
      status: 'PENDING',
      category: { id: c2.id, name: 'Perabot' },
      location: { id: l2.id, name: 'Ruang B201', building: 'Gedung B' },
    });
    expect(updated.body.report.updates).toHaveLength(1);
    expect(updated.body.report.updates[0].attachments[0].id).toBe(originalAttachmentId);

    const otherStudent = await makeUser({ role: 'STUDENT' });
    const otherClient = await signIn(server, otherStudent);
    const forbiddenOther = await otherClient.patch(`/api/reports/${reportId}`, {
      title: 'Percobaan orang lain',
    });
    expect(forbiddenOther.status).toBe(404);
    expect(forbiddenOther.body.error.code).toBe('REPORT_NOT_FOUND');

    for (const role of ['OFFICER', 'ADMIN']) {
      const roleClient = apiClient(server.baseUrl);
      await loginAs(roleClient, { role });
      const response = await roleClient.patch(`/api/reports/${reportId}`, {
        title: 'Percobaan role lain',
      });
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    }

    const anonymous = await apiClient(server.baseUrl).patch(`/api/reports/${reportId}`, {
      title: 'Percobaan tanpa cookie',
    });
    expect(anonymous.status).toBe(401);
  });

  it('rejects edits on non-pending reports and invalid field shapes', async () => {
    const owner = await makeUser({ role: 'STUDENT' });
    const ownerClient = await signIn(server, owner);
    const category = await makeCategory({ name: 'Listrik' });
    const location = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });
    const inactiveCategory = await makeCategory({ name: 'Nonaktif' });
    await prisma.category.update({ where: { id: inactiveCategory.id }, data: { isActive: false } });
    const inactiveLocation = await makeLocation({ name: 'Tutup', building: 'Gedung A' });
    await prisma.location.update({ where: { id: inactiveLocation.id }, data: { isActive: false } });
    const created = await createReport(ownerClient, {
      categoryId: category.id,
      locationId: location.id,
    });
    expect(created.status).toBe(201);
    const reportId = created.body.report.id;

    for (const body of [
      {},
      { status: 'COMPLETED' },
      { photos: [] },
      { title: 'abc' },
      { description: 'pendek' },
      { categoryId: inactiveCategory.id },
      { categoryId: 999999 },
      { categoryId: 'abc' },
      { locationId: inactiveLocation.id },
      { locationId: 999999 },
      { locationId: 'abc' },
    ]) {
      const response = await ownerClient.patch(`/api/reports/${reportId}`, body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }

    await prisma.report.update({ where: { id: reportId }, data: { status: 'VERIFIED' } });
    const verified = await ownerClient.patch(`/api/reports/${reportId}`, {
      title: 'Judul valid setelah verifikasi',
    });
    expect(verified.status).toBe(409);
    expect(verified.body.error.code).toBe('INVALID_TRANSITION');

    const unknown = await ownerClient.patch('/api/reports/999999', { title: 'Judul tidak ada' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('REPORT_NOT_FOUND');
  });

  it('keeps inactive master data visible but rejects selecting it again', async () => {
    const owner = await makeUser({ role: 'STUDENT' });
    const ownerClient = await signIn(server, owner);
    const adminClient = apiClient(server.baseUrl);
    await loginAs(adminClient, { role: 'ADMIN' });
    const category = await makeCategory({ name: 'Pendingin Ruangan' });
    const location = await makeLocation({ name: 'Ruang C301', building: 'Gedung C' });
    const created = await createReport(ownerClient, {
      categoryId: category.id,
      locationId: location.id,
      title: 'AC tidak dingin di ruangan',
    });
    expect(created.status).toBe(201);
    const reportId = created.body.report.id;

    expect((await adminClient.delete(`/api/categories/${category.id}`)).status).toBe(204);
    expect((await adminClient.delete(`/api/locations/${location.id}`)).status).toBe(204);

    const detail = await ownerClient.get(`/api/reports/${reportId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.report.category).toMatchObject({
      name: 'Pendingin Ruangan',
      isActive: false,
    });
    expect(detail.body.report.location).toMatchObject({
      name: 'Ruang C301',
      isActive: false,
    });

    const list = await ownerClient.get('/api/reports');
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].category).toMatchObject({
      name: 'Pendingin Ruangan',
      isActive: false,
    });
    expect(list.body.data[0].location).toMatchObject({
      name: 'Ruang C301',
      isActive: false,
    });

    const titleEdit = await ownerClient.patch(`/api/reports/${reportId}`, {
      title: 'AC tidak dingin sejak kemarin',
    });
    expect(titleEdit.status).toBe(200);

    const inactiveCategoryEdit = await ownerClient.patch(`/api/reports/${reportId}`, {
      categoryId: category.id,
    });
    expect(inactiveCategoryEdit.status).toBe(400);
    expect(inactiveCategoryEdit.body.error.code).toBe('VALIDATION_ERROR');

    const inactiveLocationEdit = await ownerClient.patch(`/api/reports/${reportId}`, {
      locationId: location.id,
    });
    expect(inactiveLocationEdit.status).toBe(400);
    expect(inactiveLocationEdit.body.error.code).toBe('VALIDATION_ERROR');
  });
});
