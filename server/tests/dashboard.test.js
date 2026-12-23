import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { TEST_PASSWORD, makeCategory, makeLocation, makeUser } from './helpers/factories.js';
import { apiClient, startTestServer } from './helpers/api.js';
import { createReport } from './helpers/reports.js';

const ALL_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED'];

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

function expectAllStatuses(byStatus) {
  expect(byStatus.map((row) => row.status).sort()).toEqual([...ALL_STATUSES].sort());
  for (const row of byStatus) {
    expect(row).toEqual({ status: row.status, count: expect.any(Number) });
  }
}

describe('scoped dashboard statistics', () => {
  let server;
  let uploadDir;

  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-dashboard-'));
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

  it('returns zeroed counts, all statuses, and no categories on an empty database', async () => {
    const admin = await makeUser({ role: 'ADMIN' });
    const adminClient = await signIn(server, admin);

    const response = await adminClient.get('/api/dashboard');
    expect(response.status).toBe(200);
    expect(response.body.counts).toEqual({
      total: 0,
      pending: 0,
      inProgress: 0,
      completed: 0,
      rejected: 0,
    });
    expectAllStatuses(response.body.byStatus);
    expect(response.body.byStatus).toHaveLength(6);
    expect(response.body.byStatus.every((row) => row.count === 0)).toBe(true);
    expect(response.body.byCategory).toEqual([]);
  });

  it('aggregates scoped counts, statuses, and categories for each role', async () => {
    const admin = await makeUser({ role: 'ADMIN' });
    const student1 = await makeUser({ role: 'STUDENT', name: 'Mahasiswa Satu' });
    const student2 = await makeUser({ role: 'STUDENT', name: 'Mahasiswa Dua' });
    const officer1 = await makeUser({ role: 'OFFICER', name: 'Petugas Satu' });
    const officer2 = await makeUser({ role: 'OFFICER', name: 'Petugas Dua' });
    const adminClient = await signIn(server, admin);
    const student1Client = await signIn(server, student1);
    const student2Client = await signIn(server, student2);
    const officer1Client = await signIn(server, officer1);
    const officer2Client = await signIn(server, officer2);
    const category1 = await makeCategory({ name: 'Listrik' });
    const category2 = await makeCategory({ name: 'Perabot' });
    const location = await makeLocation({ name: 'Ruang A101', building: 'Gedung A' });

    async function seedReport(client, categoryId) {
      const response = await createReport(client, {
        categoryId,
        locationId: location.id,
      });
      expect(response.status).toBe(201);
      return response.body.report.id;
    }

    const s1Pending = await seedReport(student1Client, category1.id);
    const s1Verified = await seedReport(student1Client, category1.id);
    const s1Assigned = await seedReport(student1Client, category1.id);
    const s2Rejected = await seedReport(student2Client, category1.id);
    const s2InProgress = await seedReport(student2Client, category2.id);
    const s2Completed = await seedReport(student2Client, category2.id);

    await prisma.report.update({ where: { id: s1Verified }, data: { status: 'VERIFIED' } });
    await prisma.report.update({ where: { id: s1Assigned }, data: { status: 'ASSIGNED' } });
    await prisma.report.update({ where: { id: s2Rejected }, data: { status: 'REJECTED' } });
    await prisma.report.update({
      where: { id: s2InProgress },
      data: { status: 'IN_PROGRESS' },
    });
    await prisma.report.update({ where: { id: s2Completed }, data: { status: 'COMPLETED' } });

    await prisma.assignment.createMany({
      data: [
        { reportId: s1Assigned, officerId: officer1.id, assignedById: admin.id },
        { reportId: s2InProgress, officerId: officer1.id, assignedById: admin.id },
        { reportId: s2Completed, officerId: officer2.id, assignedById: admin.id },
      ],
    });

    const adminDashboard = await adminClient.get('/api/dashboard');
    expect(adminDashboard.status).toBe(200);
    expect(adminDashboard.body.counts).toEqual({
      total: 6,
      pending: 1,
      inProgress: 3,
      completed: 1,
      rejected: 1,
    });
    expectAllStatuses(adminDashboard.body.byStatus);
    for (const status of ALL_STATUSES) {
      const row = adminDashboard.body.byStatus.find((item) => item.status === status);
      expect(row.count).toBe(1);
    }
    const statusSum = adminDashboard.body.byStatus.reduce((sum, row) => sum + row.count, 0);
    expect(statusSum).toBe(adminDashboard.body.counts.total);
    expect(
      adminDashboard.body.byCategory.reduce((sum, row) => sum + row.count, 0),
    ).toBe(6);
    expect(adminDashboard.body.byCategory).toEqual([
      { categoryId: category1.id, categoryName: 'Listrik', count: 4 },
      { categoryId: category2.id, categoryName: 'Perabot', count: 2 },
    ]);

    const deactivate = await adminClient.delete(`/api/categories/${category2.id}`);
    expect(deactivate.status).toBe(204);
    const withInactive = await adminClient.get('/api/dashboard');
    expect(withInactive.body.byCategory).toEqual([
      { categoryId: category1.id, categoryName: 'Listrik', count: 4 },
      { categoryId: category2.id, categoryName: 'Perabot', count: 2 },
    ]);

    const dashboard1 = await student1Client.get('/api/dashboard');
    expect(dashboard1.status).toBe(200);
    expect(dashboard1.body.counts).toEqual({
      total: 3,
      pending: 1,
      inProgress: 2,
      completed: 0,
      rejected: 0,
    });
    expectAllStatuses(dashboard1.body.byStatus);
    expect(dashboard1.body.byStatus).toHaveLength(6);
    expect(dashboard1.body.byCategory).toEqual([
      { categoryId: category1.id, categoryName: 'Listrik', count: 3 },
    ]);

    const dashboard2 = await student2Client.get('/api/dashboard');
    expect(dashboard2.status).toBe(200);
    expect(dashboard2.body.counts).toEqual({
      total: 3,
      pending: 0,
      inProgress: 1,
      completed: 1,
      rejected: 1,
    });
    expectAllStatuses(dashboard2.body.byStatus);
    expect(dashboard2.body.byCategory).toEqual([
      { categoryId: category2.id, categoryName: 'Perabot', count: 2 },
      { categoryId: category1.id, categoryName: 'Listrik', count: 1 },
    ]);

    const dashboardOfficer1 = await officer1Client.get('/api/dashboard');
    expect(dashboardOfficer1.status).toBe(200);
    expect(dashboardOfficer1.body.counts).toEqual({
      total: 2,
      pending: 0,
      inProgress: 2,
      completed: 0,
      rejected: 0,
    });
    expectAllStatuses(dashboardOfficer1.body.byStatus);
    expect(dashboardOfficer1.body.byStatus).toHaveLength(6);
    expect(
      dashboardOfficer1.body.byCategory.reduce((sum, row) => sum + row.count, 0),
    ).toBe(2);

    const dashboardOfficer2 = await officer2Client.get('/api/dashboard');
    expect(dashboardOfficer2.status).toBe(200);
    expect(dashboardOfficer2.body.counts).toEqual({
      total: 1,
      pending: 0,
      inProgress: 0,
      completed: 1,
      rejected: 0,
    });
    expectAllStatuses(dashboardOfficer2.body.byStatus);

    const unassignedOfficer = await makeUser({ role: 'OFFICER' });
    const unassignedClient = await signIn(server, unassignedOfficer);
    const emptyOfficer = await unassignedClient.get('/api/dashboard');
    expect(emptyOfficer.body.counts.total).toBe(0);
    expectAllStatuses(emptyOfficer.body.byStatus);
    expect(emptyOfficer.body.byCategory).toEqual([]);
  });

  it('sorts tied categories by name and requires authentication', async () => {
    const admin = await makeUser({ role: 'ADMIN' });
    const adminClient = await signIn(server, admin);
    const student = await makeUser({ role: 'STUDENT' });
    const studentClient = await signIn(server, student);
    const location = await makeLocation({ name: 'Ruang B201', building: 'Gedung B' });
    const zebra = await makeCategory({ name: 'Zebra' });
    const alpha = await makeCategory({ name: 'Alpha' });

    for (const categoryId of [zebra.id, alpha.id]) {
      const response = await createReport(studentClient, { categoryId, locationId: location.id });
      expect(response.status).toBe(201);
    }

    const response = await adminClient.get('/api/dashboard');
    expect(response.status).toBe(200);
    expect(response.body.byCategory).toEqual([
      { categoryId: alpha.id, categoryName: 'Alpha', count: 1 },
      { categoryId: zebra.id, categoryName: 'Zebra', count: 1 },
    ]);

    const anonymous = apiClient(server.baseUrl);
    const anonResponse = await anonymous.get('/api/dashboard');
    expect(anonResponse.status).toBe(401);
    expect(anonResponse.body.error.code).toBe('UNAUTHENTICATED');
  });
});
