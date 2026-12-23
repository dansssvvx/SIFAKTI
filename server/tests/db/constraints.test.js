import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma.js';
import { resetDatabase } from '../helpers/db.js';
import { makeCategory, makeLocation, makeReport, makeUser } from '../helpers/factories.js';

describe('database constraints', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects duplicate user emails', async () => {
    const user = await makeUser();
    const duplicate = prisma.user.create({
      data: {
        name: 'Duplikat',
        email: user.email,
        passwordHash: 'hash',
      },
    });
    await expect(duplicate).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rejects duplicate category names', async () => {
    const category = await makeCategory({ name: 'Listrik' });
    const duplicate = prisma.category.create({ data: { name: category.name } });
    await expect(duplicate).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rejects duplicate building and name location pairs', async () => {
    const location = await makeLocation({ building: 'Gedung A', name: 'Ruang A101' });
    const duplicate = prisma.location.create({
      data: { building: location.building, name: location.name },
    });
    await expect(duplicate).rejects.toMatchObject({ code: 'P2002' });
  });

  it('allows only one feedback per report', async () => {
    const student = await makeUser();
    const category = await makeCategory();
    const location = await makeLocation();
    const report = await makeReport({
      reporterId: student.id,
      categoryId: category.id,
      locationId: location.id,
      status: 'COMPLETED',
    });

    await prisma.feedback.create({ data: { reportId: report.id, rating: 5 } });
    const duplicate = prisma.feedback.create({ data: { reportId: report.id, rating: 4 } });

    await expect(duplicate).rejects.toMatchObject({ code: 'P2002' });
  });

  it('allows only one assignment per report', async () => {
    const student = await makeUser();
    const officer = await makeUser({ role: 'OFFICER' });
    const admin = await makeUser({ role: 'ADMIN' });
    const category = await makeCategory();
    const location = await makeLocation();
    const report = await makeReport({
      reporterId: student.id,
      categoryId: category.id,
      locationId: location.id,
      status: 'ASSIGNED',
    });

    await prisma.assignment.create({
      data: { reportId: report.id, officerId: officer.id, assignedById: admin.id },
    });
    const duplicate = prisma.assignment.create({
      data: { reportId: report.id, officerId: officer.id, assignedById: admin.id },
    });

    await expect(duplicate).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rejects feedback ratings outside 1 to 5', async () => {
    const student = await makeUser();
    const category = await makeCategory();
    const location = await makeLocation();
    const report = await makeReport({
      reporterId: student.id,
      categoryId: category.id,
      locationId: location.id,
      status: 'COMPLETED',
    });

    await expect(
      prisma.feedback.create({ data: { reportId: report.id, rating: 0 } }),
    ).rejects.toThrow();
    await expect(
      prisma.feedback.create({ data: { reportId: report.id, rating: 6 } }),
    ).rejects.toThrow();
  });

  it('rejects deleting categories and locations referenced by a report', async () => {
    const student = await makeUser();
    const category = await makeCategory();
    const location = await makeLocation();
    await makeReport({
      reporterId: student.id,
      categoryId: category.id,
      locationId: location.id,
    });

    await expect(prisma.category.delete({ where: { id: category.id } })).rejects.toMatchObject({
      code: 'P2003',
    });
    await expect(prisma.location.delete({ where: { id: location.id } })).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('rejects deleting a user who reported a report', async () => {
    const student = await makeUser();
    const category = await makeCategory();
    const location = await makeLocation();
    await makeReport({
      reporterId: student.id,
      categoryId: category.id,
      locationId: location.id,
    });

    await expect(prisma.user.delete({ where: { id: student.id } })).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('rejects attachments with zero size', async () => {
    const student = await makeUser();
    const category = await makeCategory();
    const location = await makeLocation();
    const report = await makeReport({
      reporterId: student.id,
      categoryId: category.id,
      locationId: location.id,
    });
    const update = await prisma.reportUpdate.create({
      data: { reportId: report.id, actorId: student.id, toStatus: 'PENDING' },
    });

    await expect(
      prisma.attachment.create({
        data: {
          reportUpdateId: update.id,
          originalName: 'bukti.png',
          storedName: 'stored.png',
          mimeType: 'image/png',
          sizeBytes: 0,
        },
      }),
    ).rejects.toThrow();
  });
});
