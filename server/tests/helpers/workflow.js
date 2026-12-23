import { randomUUID } from 'node:crypto';
import { prisma } from '../../src/lib/prisma.js';

export async function createAssignedReport({
  student,
  admin,
  officerId,
  categoryId,
  locationId,
}) {
  const report = await prisma.$transaction(async (tx) => {
    const created = await tx.report.create({
      data: {
        title: `Laporan ${randomUUID().slice(0, 8)}`,
        description: 'Deskripsi kerusakan fasilitas untuk pengujian workflow.',
        status: 'PENDING',
        reporterId: student.id,
        categoryId,
        locationId,
      },
      select: { id: true },
    });
    await tx.reportUpdate.create({
      data: {
        reportId: created.id,
        actorId: student.id,
        fromStatus: null,
        toStatus: 'PENDING',
        note: null,
      },
    });
    await tx.report.update({ where: { id: created.id }, data: { status: 'VERIFIED' } });
    await tx.reportUpdate.create({
      data: {
        reportId: created.id,
        actorId: admin.id,
        fromStatus: 'PENDING',
        toStatus: 'VERIFIED',
        note: null,
      },
    });
    await tx.report.update({ where: { id: created.id }, data: { status: 'ASSIGNED' } });
    await tx.assignment.create({
      data: { reportId: created.id, officerId, assignedById: admin.id },
    });
    await tx.reportUpdate.create({
      data: {
        reportId: created.id,
        actorId: admin.id,
        fromStatus: 'VERIFIED',
        toStatus: 'ASSIGNED',
        note: null,
      },
    });
    return created;
  });
  return report.id;
}
