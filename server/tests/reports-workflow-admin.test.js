import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { TEST_PASSWORD, makeCategory, makeLocation, makeUser } from './helpers/factories.js';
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

describe('admin report workflow', () => {
  let server;
  let uploadDir;
  let admin;
  let adminClient;
  let student;
  let studentClient;
  let officer;
  let officerClient;
  let category;
  let location;

  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-workflow-admin-'));
    server = await startTestServer({ uploadDir });
  });

  beforeEach(async () => {
    await resetDatabase();
    await clearDir(uploadDir);
    admin = await makeUser({ role: 'ADMIN', name: 'Admin Uji' });
    student = await makeUser({ role: 'STUDENT', name: 'Mahasiswa Uji' });
    officer = await makeUser({ role: 'OFFICER', name: 'Petugas Uji' });
    adminClient = await signIn(server, admin);
    studentClient = await signIn(server, student);
    officerClient = await signIn(server, officer);
    category = await makeCategory({ name: 'Listrik' });
    location = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
    await fs.rm(uploadDir, { recursive: true, force: true });
  });

  async function newPendingReport() {
    const response = await createReport(studentClient, {
      categoryId: category.id,
      locationId: location.id,
    });
    expect(response.status).toBe(201);
    return response.body.report.id;
  }

  it('verifies a pending report with an optional note', async () => {
    const reportId = await newPendingReport();
    const before = await prisma.reportUpdate.count({ where: { reportId } });
    expect(before).toBe(1);

    const withoutNote = await adminClient.post(`/api/reports/${reportId}/verify`, {});
    expect(withoutNote.status).toBe(200);
    expect(withoutNote.body.report.status).toBe('VERIFIED');
    const verifyUpdate = withoutNote.body.report.updates.at(-1);
    expect(verifyUpdate).toMatchObject({
      fromStatus: 'PENDING',
      toStatus: 'VERIFIED',
      note: null,
      actor: { id: admin.id, role: 'ADMIN' },
    });

    const secondReportId = await newPendingReport();
    const withNote = await adminClient.post(`/api/reports/${secondReportId}/verify`, {
      note: '  Bukti lengkap dan valid  ',
    });
    expect(withNote.status).toBe(200);
    expect(withNote.body.report.status).toBe('VERIFIED');
    expect(withNote.body.report.updates.at(-1)).toMatchObject({
      fromStatus: 'PENDING',
      toStatus: 'VERIFIED',
      note: 'Bukti lengkap dan valid',
      actor: { id: admin.id, name: 'Admin Uji', role: 'ADMIN' },
    });
  });

  it('rejects with a required reason and treats rejection as final', async () => {
    const reportId = await newPendingReport();

    const missing = await adminClient.post(`/api/reports/${reportId}/reject`, {});
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');

    const tooShort = await adminClient.post(`/api/reports/${reportId}/reject`, {
      reason: '123456789',
    });
    expect(tooShort.status).toBe(400);
    expect(tooShort.body.error.code).toBe('VALIDATION_ERROR');

    const tooLong = await adminClient.post(`/api/reports/${reportId}/reject`, {
      reason: 'x'.repeat(1001),
    });
    expect(tooLong.status).toBe(400);

    const reason = 'Foto bukti kurang jelas dan tidak sesuai lokasi';
    const rejected = await adminClient.post(`/api/reports/${reportId}/reject`, { reason });
    expect(rejected.status).toBe(200);
    expect(rejected.body.report.status).toBe('REJECTED');
    expect(rejected.body.report.updates.at(-1)).toMatchObject({
      fromStatus: 'PENDING',
      toStatus: 'REJECTED',
      note: reason,
      actor: { id: admin.id, role: 'ADMIN' },
    });

    const verifyAfterReject = await adminClient.post(`/api/reports/${reportId}/verify`, {});
    expect(verifyAfterReject.status).toBe(409);
    expect(verifyAfterReject.body.error.code).toBe('INVALID_TRANSITION');

    const rejectAgain = await adminClient.post(`/api/reports/${reportId}/reject`, { reason });
    expect(rejectAgain.status).toBe(409);
  });

  it('allows one sequential verify and returns 409 on the second', async () => {
    const reportId = await newPendingReport();

    expect((await adminClient.post(`/api/reports/${reportId}/verify`, {})).status).toBe(200);
    const second = await adminClient.post(`/api/reports/${reportId}/verify`, {});
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('INVALID_TRANSITION');

    const verifyRows = await prisma.reportUpdate.count({
      where: { reportId, fromStatus: 'PENDING', toStatus: 'VERIFIED' },
    });
    expect(verifyRows).toBe(1);
  });

  it('serializes concurrent verify requests to one 200 and one 409', async () => {
    const reportId = await newPendingReport();

    const responses = await Promise.all([
      adminClient.post(`/api/reports/${reportId}/verify`, {}),
      adminClient.post(`/api/reports/${reportId}/verify`, {}),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const rejected = responses.find((response) => response.status === 409);
    expect(rejected.body.error.code).toBe('INVALID_TRANSITION');

    const stored = await prisma.report.findUnique({ where: { id: reportId } });
    expect(stored.status).toBe('VERIFIED');
    const verifyRows = await prisma.reportUpdate.count({
      where: { reportId, fromStatus: 'PENDING', toStatus: 'VERIFIED' },
    });
    expect(verifyRows).toBe(1);
  });

  it('enforces admin role, authentication, validation limits, and unknown report ids', async () => {
    const reportId = await newPendingReport();

    for (const client of [studentClient, officerClient]) {
      const verify = await client.post(`/api/reports/${reportId}/verify`, {});
      expect(verify.status).toBe(403);
      expect(verify.body.error.code).toBe('FORBIDDEN');

      const reject = await client.post(`/api/reports/${reportId}/reject`, {
        reason: 'Alasan yang cukup panjang',
      });
      expect(reject.status).toBe(403);

      const assign = await client.post(`/api/reports/${reportId}/assign`, {
        officerId: officer.id,
      });
      expect(assign.status).toBe(403);
    }

    const anonymous = apiClient(server.baseUrl);
    expect((await anonymous.post(`/api/reports/${reportId}/verify`, {})).status).toBe(401);

    const longNote = await adminClient.post(`/api/reports/${reportId}/verify`, {
      note: 'x'.repeat(1001),
    });
    expect(longNote.status).toBe(400);
    expect(longNote.body.error.code).toBe('VALIDATION_ERROR');

    for (const action of ['verify', 'reject', 'assign']) {
      const body =
        action === 'reject'
          ? { reason: 'Alasan yang cukup panjang' }
          : action === 'assign'
            ? { officerId: officer.id }
            : {};
      const response = await adminClient.post(`/api/reports/999999/${action}`, body);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('REPORT_NOT_FOUND');
    }
  });

  it('assigns verified reports only to active officers and never assigns twice', async () => {
    const reportId = await newPendingReport();

    const assignPending = await adminClient.post(`/api/reports/${reportId}/assign`, {
      officerId: officer.id,
    });
    expect(assignPending.status).toBe(409);
    expect(assignPending.body.error.code).toBe('INVALID_TRANSITION');

    expect((await adminClient.post(`/api/reports/${reportId}/verify`, {})).status).toBe(200);

    const inactiveOfficer = await makeUser({ role: 'OFFICER', isActive: false });
    for (const officerId of [
      999999,
      student.id,
      admin.id,
      inactiveOfficer.id,
    ]) {
      const response = await adminClient.post(`/api/reports/${reportId}/assign`, {
        officerId,
      });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_OFFICER');
    }

    for (const officerId of [undefined, 'abc', 0]) {
      const response = await adminClient.post(`/api/reports/${reportId}/assign`, {
        officerId,
      });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }

    const unchanged = await prisma.report.findUnique({ where: { id: reportId } });
    expect(unchanged.status).toBe('VERIFIED');
    expect(await prisma.assignment.count({ where: { reportId } })).toBe(0);

    const assigned = await adminClient.post(`/api/reports/${reportId}/assign`, {
      officerId: officer.id,
      note: 'Ditugaskan ke petugas lapangan',
    });
    expect(assigned.status).toBe(200);
    expect(assigned.body.report.status).toBe('ASSIGNED');
    expect(assigned.body.report.assignment).toMatchObject({
      officer: { id: officer.id, name: 'Petugas Uji' },
    });
    expect(assigned.body.report.updates.at(-1)).toMatchObject({
      fromStatus: 'VERIFIED',
      toStatus: 'ASSIGNED',
      note: 'Ditugaskan ke petugas lapangan',
      actor: { id: admin.id, role: 'ADMIN' },
    });

    const again = await adminClient.post(`/api/reports/${reportId}/assign`, {
      officerId: officer.id,
    });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_TRANSITION');

    const verifyAssigned = await adminClient.post(`/api/reports/${reportId}/verify`, {});
    expect(verifyAssigned.status).toBe(409);
    expect(verifyAssigned.body.error.code).toBe('INVALID_TRANSITION');

    expect(await prisma.assignment.count({ where: { reportId } })).toBe(1);
  });
});
