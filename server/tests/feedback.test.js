import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { TEST_PASSWORD, makeCategory, makeLocation, makeUser } from './helpers/factories.js';
import { apiClient, startTestServer } from './helpers/api.js';
import { createReport } from './helpers/reports.js';
import { createAssignedReport, createCompletedReport } from './helpers/workflow.js';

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

describe('report feedback', () => {
  let server;
  let uploadDir;
  let admin;
  let student;
  let otherStudent;
  let officer;
  let studentClient;
  let otherStudentClient;
  let adminClient;
  let officerClient;
  let category;
  let location;

  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-feedback-'));
    server = await startTestServer({ uploadDir });
  });

  beforeEach(async () => {
    await resetDatabase();
    await clearDir(uploadDir);
    admin = await makeUser({ role: 'ADMIN', name: 'Admin Uji' });
    student = await makeUser({ role: 'STUDENT', name: 'Mahasiswa Uji' });
    otherStudent = await makeUser({ role: 'STUDENT', name: 'Mahasiswa Lain' });
    officer = await makeUser({ role: 'OFFICER', name: 'Petugas Uji' });
    studentClient = await signIn(server, student);
    otherStudentClient = await signIn(server, otherStudent);
    adminClient = await signIn(server, admin);
    officerClient = await signIn(server, officer);
    category = await makeCategory({ name: 'Listrik' });
    location = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
    await fs.rm(uploadDir, { recursive: true, force: true });
  });

  async function completedReport() {
    return createCompletedReport({
      student,
      admin,
      officer,
      officerId: officer.id,
      categoryId: category.id,
      locationId: location.id,
    });
  }

  it('lets the owner give one feedback on a completed report and shows it on detail', async () => {
    const reportId = await completedReport();
    const updatesBefore = await prisma.reportUpdate.count({ where: { reportId } });

    const created = await studentClient.post(`/api/reports/${reportId}/feedback`, {
      rating: 5,
      comment: 'Cepat',
    });
    expect(created.status).toBe(201);
    expect(created.body.feedback).toMatchObject({ rating: 5, comment: 'Cepat' });
    expect(created.body.feedback.id).toEqual(expect.any(Number));
    expect(created.body.feedback.createdAt).toEqual(expect.any(String));

    const detail = await studentClient.get(`/api/reports/${reportId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.report.feedback).toMatchObject({
      id: created.body.feedback.id,
      rating: 5,
      comment: 'Cepat',
    });
    expect(await prisma.reportUpdate.count({ where: { reportId } })).toBe(updatesBefore);

    const again = await studentClient.post(`/api/reports/${reportId}/feedback`, {
      rating: 4,
      comment: 'Kedua kali',
    });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('FEEDBACK_EXISTS');

    for (const method of ['patch', 'delete']) {
      const mutation = await studentClient[method](`/api/reports/${reportId}/feedback`);
      expect(mutation.status).toBe(404);
    }
    expect(await prisma.feedback.count({ where: { reportId } })).toBe(1);
  });

  it('trims blank comments to null and allows feedback without a comment', async () => {
    const reportId = await completedReport();

    const blank = await studentClient.post(`/api/reports/${reportId}/feedback`, {
      rating: 4,
      comment: '   ',
    });
    expect(blank.status).toBe(201);
    expect(blank.body.feedback.comment).toBeNull();

    const secondReportId = await completedReport();
    const noComment = await studentClient.post(`/api/reports/${secondReportId}/feedback`, {
      rating: 3,
    });
    expect(noComment.status).toBe(201);
    expect(noComment.body.feedback.comment).toBeNull();
  });

  it('allows only one of two concurrent feedback submissions', async () => {
    const reportId = await completedReport();

    const responses = await Promise.all([
      studentClient.post(`/api/reports/${reportId}/feedback`, { rating: 5 }),
      studentClient.post(`/api/reports/${reportId}/feedback`, { rating: 4 }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const conflict = responses.find((response) => response.status === 409);
    expect(conflict.body.error.code).toBe('FEEDBACK_EXISTS');
    expect(await prisma.feedback.count({ where: { reportId } })).toBe(1);
  });

  it('validates rating and comment', async () => {
    const reportId = await completedReport();

    for (const body of [
      { rating: 0 },
      { rating: 6 },
      { rating: 4.5 },
      { rating: '5' },
      { rating: null },
      {},
      { rating: 5, comment: 'x'.repeat(1001) },
      { rating: 5, comment: 123 },
    ]) {
      const response = await studentClient.post(`/api/reports/${reportId}/feedback`, body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect(await prisma.feedback.count({ where: { reportId } })).toBe(0);
  });

  it('limits feedback to the owner student and requires authentication', async () => {
    const reportId = await completedReport();

    const other = await otherStudentClient.post(`/api/reports/${reportId}/feedback`, {
      rating: 5,
    });
    expect(other.status).toBe(404);
    expect(other.body.error.code).toBe('REPORT_NOT_FOUND');

    for (const client of [adminClient, officerClient]) {
      const response = await client.post(`/api/reports/${reportId}/feedback`, { rating: 5 });
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    }

    const anonymous = apiClient(server.baseUrl);
    const anonResponse = await anonymous.post(`/api/reports/${reportId}/feedback`, { rating: 5 });
    expect(anonResponse.status).toBe(401);
    expect(anonResponse.body.error.code).toBe('UNAUTHENTICATED');
    expect(await prisma.feedback.count()).toBe(0);
  });

  it('rejects feedback on non-completed and unknown reports', async () => {
    const pending = await createReport(studentClient, {
      categoryId: category.id,
      locationId: location.id,
    });
    expect(pending.status).toBe(201);
    const pendingId = pending.body.report.id;
    const pendingResponse = await studentClient.post(`/api/reports/${pendingId}/feedback`, {
      rating: 5,
    });
    expect(pendingResponse.status).toBe(409);
    expect(pendingResponse.body.error.code).toBe('REPORT_NOT_COMPLETED');

    const assignedId = await createAssignedReport({
      student,
      admin,
      officerId: officer.id,
      categoryId: category.id,
      locationId: location.id,
    });
    const assignedResponse = await studentClient.post(`/api/reports/${assignedId}/feedback`, {
      rating: 5,
    });
    expect(assignedResponse.status).toBe(409);
    expect(assignedResponse.body.error.code).toBe('REPORT_NOT_COMPLETED');

    await prisma.report.update({ where: { id: assignedId }, data: { status: 'IN_PROGRESS' } });
    const inProgressResponse = await studentClient.post(`/api/reports/${assignedId}/feedback`, {
      rating: 5,
    });
    expect(inProgressResponse.status).toBe(409);
    expect(inProgressResponse.body.error.code).toBe('REPORT_NOT_COMPLETED');

    await prisma.report.update({ where: { id: pendingId }, data: { status: 'REJECTED' } });
    const rejectedResponse = await studentClient.post(`/api/reports/${pendingId}/feedback`, {
      rating: 5,
    });
    expect(rejectedResponse.status).toBe(409);
    expect(rejectedResponse.body.error.code).toBe('REPORT_NOT_COMPLETED');

    const unknown = await studentClient.post('/api/reports/999999/feedback', { rating: 5 });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('REPORT_NOT_FOUND');
    expect(await prisma.feedback.count()).toBe(0);
  });
});
