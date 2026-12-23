import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { TEST_PASSWORD, makeCategory, makeLocation, makeUser } from './helpers/factories.js';
import { loginAs } from './helpers/auth.js';
import { apiClient, startTestServer } from './helpers/api.js';
import {
  JPEG_BYTES,
  PNG_BYTES,
  createReport,
  imageFile,
} from './helpers/reports.js';

const UUID_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;

async function clearDir(dir) {
  for (const entry of await fs.readdir(dir)) {
    await fs.unlink(path.join(dir, entry));
  }
}

async function listFiles(dir) {
  return (await fs.readdir(dir)).sort();
}

async function loginStudent(server, extra = {}) {
  const student = await makeUser({ role: 'STUDENT', ...extra });
  const client = apiClient(server.baseUrl);
  await client.post('/api/auth/login', { email: student.email, password: TEST_PASSWORD });
  return { student, client };
}

describe('report creation', () => {
  let server;
  let uploadDir;

  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-reports-'));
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

  it('lets a student create a report with PNG and JPEG proof photos', async () => {
    const { student, client } = await loginStudent(server, { name: 'Pelapor Utama' });
    const category = await makeCategory({ name: 'Listrik' });
    const location = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });

    const response = await createReport(client, {
      categoryId: category.id,
      locationId: location.id,
      title: 'Keran bocor di laboratorium',
      description: 'Keran wastafel di laboratorium bocor dan air menggenang di lantai.',
      photos: [
        imageFile(),
        imageFile({ bytes: JPEG_BYTES, name: 'foto.jpg', type: 'image/jpeg' }),
      ],
    });

    expect(response.status).toBe(201);
    const report = response.body.report;
    expect(report).toMatchObject({
      title: 'Keran bocor di laboratorium',
      status: 'PENDING',
      reporter: { id: student.id, name: 'Pelapor Utama' },
      category: { id: category.id, name: 'Listrik', isActive: true },
      location: { id: location.id, name: 'Ruang A101', building: 'Gedung A', isActive: true },
    });

    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('tokenVersion');
    expect(serialized).not.toContain('storedName');

    expect(report.updates).toHaveLength(1);
    const update = report.updates[0];
    expect(update).toMatchObject({
      fromStatus: null,
      toStatus: 'PENDING',
      actor: { id: student.id, name: 'Pelapor Utama', role: 'STUDENT' },
    });
    expect(update.attachments).toHaveLength(2);
    for (const attachment of update.attachments) {
      expect(attachment.url).toBe(`/api/attachments/${attachment.id}/file`);
      expect(attachment.storedName).toBeUndefined();
      expect(attachment.originalName).toBeTruthy();
      expect(attachment.sizeBytes).toBeGreaterThan(0);
    }
    expect(update.attachments.map((attachment) => attachment.originalName)).toEqual([
      'bukti.png',
      'foto.jpg',
    ]);
    expect(update.attachments.map((attachment) => attachment.mimeType)).toEqual([
      'image/png',
      'image/jpeg',
    ]);

    const stored = await prisma.attachment.findMany({ orderBy: { id: 'asc' } });
    expect(stored).toHaveLength(2);
    const files = await listFiles(uploadDir);
    expect(files).toHaveLength(2);
    for (const attachment of stored) {
      expect(attachment.storedName).toMatch(UUID_FILE);
      expect(files).toContain(attachment.storedName);
      expect(attachment.originalName).toMatch(/^(bukti\.png|foto\.jpg)$/);
    }
    expect(stored.map((attachment) => attachment.storedName)).not.toContain('bukti.png');
  });

  it('rejects missing, too many, spoofed, fake-MIME, and oversized photos', async () => {
    const { client } = await loginStudent(server);

    const zero = await createReport(client, { photos: [] });
    expect(zero.status).toBe(400);
    expect(zero.body.error.code).toBe('VALIDATION_ERROR');

    const four = await createReport(client, {
      photos: [imageFile(), imageFile(), imageFile(), imageFile()],
    });
    expect(four.status).toBe(400);

    const spoofed = await createReport(client, {
      photos: [
        imageFile({ bytes: Buffer.from('bukan gambar'), name: 'palsu.png', type: 'image/png' }),
      ],
    });
    expect(spoofed.status).toBe(415);
    expect(spoofed.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    const fakeMime = await createReport(client, {
      photos: [
        imageFile({
          bytes: Buffer.from('%PDF-1.4\nbukan gambar'),
          name: 'dokumen.pdf',
          type: 'application/pdf',
        }),
      ],
    });
    expect(fakeMime.status).toBe(415);
    expect(fakeMime.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    const bigBytes = Buffer.alloc(5 * 1024 * 1024 + 1);
    PNG_BYTES.copy(bigBytes);
    const tooLarge = await createReport(client, {
      photos: [imageFile({ bytes: bigBytes, name: 'besar.png', type: 'image/png' })],
    });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('FILE_TOO_LARGE');

    expect(await listFiles(uploadDir)).toEqual([]);
    expect(await prisma.report.count()).toBe(0);
    expect(await prisma.attachment.count()).toBe(0);
  });

  it('validates title, description, and active category and location without leaving files', async () => {
    const { client } = await loginStudent(server);
    const inactiveCategory = await makeCategory({ name: 'Nonaktif' });
    await prisma.category.update({ where: { id: inactiveCategory.id }, data: { isActive: false } });
    const inactiveLocation = await makeLocation({ name: 'Ruang Tutup', building: 'Gedung A' });
    await prisma.location.update({ where: { id: inactiveLocation.id }, data: { isActive: false } });

    const cases = [
      { title: 'Pend', description: 'Deskripsi yang cukup panjang.' },
      { title: 'x'.repeat(121), description: 'Deskripsi yang cukup panjang.' },
      { title: 'Judul valid', description: 'Sembilan' },
      { title: 'Judul valid', description: 'x'.repeat(2001) },
      { categoryId: 999999 },
      { categoryId: 'abc' },
      { categoryId: inactiveCategory.id },
      { locationId: 999999 },
      { locationId: 'abc' },
      { locationId: inactiveLocation.id },
    ];

    for (const overrides of cases) {
      const response = await createReport(client, overrides);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }

    expect(await listFiles(uploadDir)).toEqual([]);
    expect(await prisma.report.count()).toBe(0);
  });

  it('allows only authenticated students to create reports', async () => {
    const anonymous = apiClient(server.baseUrl);
    const anonResponse = await createReport(anonymous);
    expect(anonResponse.status).toBe(401);
    expect(anonResponse.body.error.code).toBe('UNAUTHENTICATED');

    for (const role of ['ADMIN', 'OFFICER']) {
      const client = apiClient(server.baseUrl);
      await loginAs(client, { role });
      const response = await createReport(client);
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    }

    expect(await listFiles(uploadDir)).toEqual([]);
    expect(await prisma.report.count()).toBe(0);
  });

  it('limits report detail to the owner, assigned officer, and admin', async () => {
    const { student: owner, client: ownerClient } = await loginStudent(server);
    const created = await createReport(ownerClient, { title: 'Atap bocor di gedung' });
    expect(created.status).toBe(201);
    const reportId = created.body.report.id;

    const ownDetail = await ownerClient.get(`/api/reports/${reportId}`);
    expect(ownDetail.status).toBe(200);
    expect(ownDetail.body.report.id).toBe(reportId);

    const { client: otherStudent } = await loginStudent(server);
    expect((await otherStudent.get(`/api/reports/${reportId}`)).status).toBe(404);

    const { student: unassignedOfficer, client: unassignedOfficerClient } = await loginStudent(
      server,
      { role: 'OFFICER' },
    );
    const unassigned = await unassignedOfficerClient.get(`/api/reports/${reportId}`);
    expect(unassigned.status).toBe(404);
    expect(unassigned.body.error.code).toBe('REPORT_NOT_FOUND');

    const { student: assignedOfficer, client: assignedClient } = await loginStudent(server, {
      role: 'OFFICER',
    });
    const admin = await makeUser({ role: 'ADMIN' });
    await prisma.assignment.create({
      data: { reportId, officerId: assignedOfficer.id, assignedById: admin.id },
    });
    expect((await assignedClient.get(`/api/reports/${reportId}`)).status).toBe(200);

    const adminClient = apiClient(server.baseUrl);
    await loginAs(adminClient, { role: 'ADMIN' });
    expect((await adminClient.get(`/api/reports/${reportId}`)).status).toBe(200);

    const unknown = await ownerClient.get('/api/reports/999999');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('REPORT_NOT_FOUND');
    expect(unassignedOfficer.id).not.toBe(owner.id);
  });

  it('does not expose uploaded files through a public static path', async () => {
    const { client } = await loginStudent(server);
    const created = await createReport(client);
    expect(created.status).toBe(201);
    const attachment = await prisma.attachment.findFirst();

    const direct = await client.get(`/storage/uploads/${attachment.storedName}`);
    expect(direct.status).toBe(404);
  });
});
