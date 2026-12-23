import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { TEST_PASSWORD, makeCategory, makeLocation, makeUser } from './helpers/factories.js';
import { apiClient, startTestServer } from './helpers/api.js';
import {
  JPEG_BYTES,
  PNG_BYTES,
  imageFile,
  noteForm,
} from './helpers/reports.js';
import { createAssignedReport } from './helpers/workflow.js';

async function clearDir(dir) {
  for (const entry of await fs.readdir(dir)) {
    await fs.unlink(path.join(dir, entry));
  }
}

async function listFiles(dir) {
  return (await fs.readdir(dir)).sort();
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

describe('officer report workflow', () => {
  let server;
  let uploadDir;
  let admin;
  let student;
  let officer;
  let otherOfficer;
  let adminClient;
  let studentClient;
  let officerClient;
  let otherOfficerClient;
  let category;
  let location;

  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-workflow-officer-'));
    server = await startTestServer({ uploadDir });
  });

  beforeEach(async () => {
    await resetDatabase();
    await clearDir(uploadDir);
    admin = await makeUser({ role: 'ADMIN', name: 'Admin Uji' });
    student = await makeUser({ role: 'STUDENT', name: 'Mahasiswa Uji' });
    officer = await makeUser({ role: 'OFFICER', name: 'Petugas Satu' });
    otherOfficer = await makeUser({ role: 'OFFICER', name: 'Petugas Dua' });
    adminClient = await signIn(server, admin);
    studentClient = await signIn(server, student);
    officerClient = await signIn(server, officer);
    otherOfficerClient = await signIn(server, otherOfficer);
    category = await makeCategory({ name: 'Listrik' });
    location = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
    await fs.rm(uploadDir, { recursive: true, force: true });
  });

  async function assignedReport() {
    return createAssignedReport({
      student,
      admin,
      officerId: officer.id,
      categoryId: category.id,
      locationId: location.id,
    });
  }

  it('lets the assigned officer start with an empty note and no photos', async () => {
    const reportId = await assignedReport();

    const started = await officerClient.post(`/api/reports/${reportId}/start`, {});
    expect(started.status).toBe(200);
    expect(started.body.report.status).toBe('IN_PROGRESS');
    expect(started.body.report.updates.at(-1)).toMatchObject({
      fromStatus: 'ASSIGNED',
      toStatus: 'IN_PROGRESS',
      note: null,
      actor: { id: officer.id, name: 'Petugas Satu', role: 'OFFICER' },
    });
    expect(started.body.report.updates.at(-1).attachments).toEqual([]);

    const again = await officerClient.post(`/api/reports/${reportId}/start`, {});
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('stores note and up to three photos on the start update and rejects bad uploads', async () => {
    const reportId = await assignedReport();

    const withPhotos = await officerClient.post(
      `/api/reports/${reportId}/start`,
      noteForm({
        note: '  Mulai pengecekan di lapangan  ',
        photos: [
          imageFile({ name: 'mulai-1.png' }),
          imageFile({ bytes: JPEG_BYTES, name: 'mulai-2.jpg', type: 'image/jpeg' }),
        ],
      }),
    );
    expect(withPhotos.status).toBe(200);
    expect(withPhotos.body.report.status).toBe('IN_PROGRESS');
    const update = withPhotos.body.report.updates.at(-1);
    expect(update.note).toBe('Mulai pengecekan di lapangan');
    expect(update.attachments).toHaveLength(2);
    expect(update.attachments.map((item) => item.url)).toEqual(
      update.attachments.map((item) => `/api/attachments/${item.id}/file`),
    );
    expect(await listFiles(uploadDir)).toHaveLength(2);

    const secondId = await assignedReport();
    const filesBefore = await listFiles(uploadDir);
    const tooMany = await officerClient.post(
      `/api/reports/${secondId}/start`,
      noteForm({
        photos: [imageFile(), imageFile(), imageFile(), imageFile()],
      }),
    );
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.code).toBe('VALIDATION_ERROR');
    expect(await listFiles(uploadDir)).toEqual(filesBefore);

    const spoofed = await officerClient.post(
      `/api/reports/${secondId}/start`,
      noteForm({
        photos: [imageFile({ bytes: Buffer.from('teks palsu'), name: 'palsu.png' })],
      }),
    );
    expect(spoofed.status).toBe(415);
    expect(spoofed.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    expect(await listFiles(uploadDir)).toEqual(filesBefore);
    expect((await prisma.report.findUnique({ where: { id: secondId } })).status).toBe('ASSIGNED');
  });

  it('scopes officer actions to the assigned officer and role', async () => {
    const reportId = await assignedReport();

    const otherStart = await otherOfficerClient.post(`/api/reports/${reportId}/start`, {});
    expect(otherStart.status).toBe(404);
    expect(otherStart.body.error.code).toBe('REPORT_NOT_FOUND');

    const otherComplete = await otherOfficerClient.post(
      `/api/reports/${reportId}/complete`,
      noteForm({
        note: 'Mencoba menyelesaikan laporan orang lain',
        photos: [imageFile()],
      }),
    );
    expect(otherComplete.status).toBe(404);
    expect(otherComplete.body.error.code).toBe('REPORT_NOT_FOUND');
    expect(await listFiles(uploadDir)).toEqual([]);

    for (const client of [adminClient, studentClient]) {
      expect((await client.post(`/api/reports/${reportId}/start`, {})).status).toBe(403);
      const complete = await client.post(
        `/api/reports/${reportId}/complete`,
        noteForm({
          note: 'Perbaikan sudah selesai dilakukan.',
          photos: [imageFile()],
        }),
      );
      expect(complete.status).toBe(403);
      expect(complete.body.error.code).toBe('FORBIDDEN');
    }

    const anonymous = apiClient(server.baseUrl);
    expect((await anonymous.post(`/api/reports/${reportId}/start`, {})).status).toBe(401);
    expect(await listFiles(uploadDir)).toEqual([]);
  });

  it('rejects completing before start and removes uploaded files on failed transition', async () => {
    const reportId = await assignedReport();
    const filesBefore = await listFiles(uploadDir);

    const early = await officerClient.post(
      `/api/reports/${reportId}/complete`,
      noteForm({
        note: 'Perbaikan selesai padahal belum mulai.',
        photos: [imageFile()],
      }),
    );
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('INVALID_TRANSITION');
    expect(await listFiles(uploadDir)).toEqual(filesBefore);
    expect(await prisma.attachment.count()).toBe(0);
    expect((await prisma.report.findUnique({ where: { id: reportId } })).status).toBe('ASSIGNED');
  });

  it('completes with a required note and one to three valid photos, then becomes final', async () => {
    const reportId = await assignedReport();

    const started = await officerClient.post(`/api/reports/${reportId}/start`, {});
    expect(started.status).toBe(200);

    const invalidCases = [
      noteForm({ photos: [imageFile()] }),
      noteForm({ note: '123456789', photos: [imageFile()] }),
      noteForm({ note: 'x'.repeat(1001), photos: [imageFile()] }),
      noteForm({ note: 'Perbaikan selesai dengan baik.' }),
      noteForm({ note: 'Perbaikan selesai dengan baik.', photos: [] }),
    ];
    for (const form of invalidCases) {
      const response = await officerClient.post(`/api/reports/${reportId}/complete`, form);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
    const spoofed = await officerClient.post(
      `/api/reports/${reportId}/complete`,
      noteForm({
        note: 'Perbaikan selesai dengan baik.',
        photos: [
          imageFile({ bytes: Buffer.from('%PDF-1.4'), name: 'palsu.png' }),
        ],
      }),
    );
    expect(spoofed.status).toBe(415);
    expect(spoofed.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    expect(await listFiles(uploadDir)).toEqual([]);
    expect(await prisma.attachment.count()).toBe(0);

    const completed = await officerClient.post(
      `/api/reports/${reportId}/complete`,
      noteForm({
        note: '  Keran sudah diganti dan tidak bocor lagi  ',
        photos: [
          imageFile({ name: 'selesai-1.png' }),
          imageFile({ bytes: JPEG_BYTES, name: 'selesai-2.jpg', type: 'image/jpeg' }),
          imageFile({ bytes: PNG_BYTES, name: 'selesai-3.png' }),
        ],
      }),
    );
    expect(completed.status).toBe(200);
    expect(completed.body.report.status).toBe('COMPLETED');
    const update = completed.body.report.updates.at(-1);
    expect(update).toMatchObject({
      fromStatus: 'IN_PROGRESS',
      toStatus: 'COMPLETED',
      note: 'Keran sudah diganti dan tidak bocor lagi',
      actor: { id: officer.id, role: 'OFFICER' },
    });
    expect(update.attachments).toHaveLength(3);
    expect(update.attachments.map((item) => item.originalName)).toEqual([
      'selesai-1.png',
      'selesai-2.jpg',
      'selesai-3.png',
    ]);
    expect(await listFiles(uploadDir)).toHaveLength(3);

    const completeAgain = await officerClient.post(
      `/api/reports/${reportId}/complete`,
      noteForm({
        note: 'Mencoba menyelesaikan untuk kedua kalinya.',
        photos: [imageFile()],
      }),
    );
    expect(completeAgain.status).toBe(409);
    expect(completeAgain.body.error.code).toBe('INVALID_TRANSITION');
    const startAgain = await officerClient.post(`/api/reports/${reportId}/start`, {});
    expect(startAgain.status).toBe(409);
    expect(await listFiles(uploadDir)).toHaveLength(3);
  });

  it('allows only one of two concurrent completions', async () => {
    const reportId = await assignedReport();
    expect((await officerClient.post(`/api/reports/${reportId}/start`, {})).status).toBe(200);

    const responses = await Promise.all([
      officerClient.post(
        `/api/reports/${reportId}/complete`,
        noteForm({
          note: 'Penyelesaian pertama secara paralel.',
          photos: [imageFile({ name: 'paralel-1.png' })],
        }),
      ),
      officerClient.post(
        `/api/reports/${reportId}/complete`,
        noteForm({
          note: 'Penyelesaian kedua secara paralel.',
          photos: [imageFile({ name: 'paralel-2.png' })],
        }),
      ),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const loser = responses.find((response) => response.status === 409);
    expect(loser.body.error.code).toBe('INVALID_TRANSITION');

    const completionRows = await prisma.reportUpdate.count({
      where: { reportId, fromStatus: 'IN_PROGRESS', toStatus: 'COMPLETED' },
    });
    expect(completionRows).toBe(1);
    const attachments = await prisma.attachment.findMany({
      where: { reportUpdate: { reportId, toStatus: 'COMPLETED' } },
    });
    expect(attachments).toHaveLength(1);
    expect(await listFiles(uploadDir)).toHaveLength(1);
  });
});
