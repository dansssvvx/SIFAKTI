import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { removeStoredFiles, validateAndStoreImages } from '../../lib/images.js';
import { assertCanViewReport } from './report.policy.js';
import { validateReportCreate } from './report.validation.js';

const REPORT_DETAIL_SELECT = {
  id: true,
  title: true,
  description: true,
  status: true,
  reporterId: true,
  categoryId: true,
  locationId: true,
  createdAt: true,
  updatedAt: true,
  reporter: { select: { id: true, name: true } },
  category: { select: { id: true, name: true, isActive: true } },
  location: { select: { id: true, name: true, building: true, floor: true, isActive: true } },
  assignment: {
    select: {
      id: true,
      officerId: true,
      assignedAt: true,
      officer: { select: { id: true, name: true } },
    },
  },
  feedback: { select: { id: true, rating: true, comment: true, createdAt: true } },
  updates: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      fromStatus: true,
      toStatus: true,
      note: true,
      createdAt: true,
      actor: { select: { id: true, name: true, role: true } },
      attachments: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          originalName: true,
          storedName: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
        },
      },
    },
  },
};

export async function getReportDetail({ user, reportId }) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: REPORT_DETAIL_SELECT,
  });
  if (!report) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Laporan tidak ditemukan');
  }
  assertCanViewReport(user, report);
  return { report };
}

export async function createReport({ user, data, files, uploadDir }) {
  const fields = validateReportCreate(data);
  const [category, location] = await Promise.all([
    prisma.category.findFirst({
      where: { id: fields.categoryId, isActive: true },
      select: { id: true },
    }),
    prisma.location.findFirst({
      where: { id: fields.locationId, isActive: true },
      select: { id: true },
    }),
  ]);
  if (!category) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Kategori tidak ditemukan atau tidak aktif', {
      field: 'categoryId',
    });
  }
  if (!location) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Lokasi tidak ditemukan atau tidak aktif', {
      field: 'locationId',
    });
  }

  const stored = await validateAndStoreImages(files, { min: 1, max: 3 }, uploadDir);
  const storedNames = stored.map((image) => image.storedName);
  let reportId;

  try {
    reportId = await prisma.$transaction(async (tx) => {
      const created = await tx.report.create({
        data: {
          title: fields.title,
          description: fields.description,
          status: 'PENDING',
          reporterId: user.id,
          categoryId: fields.categoryId,
          locationId: fields.locationId,
        },
        select: { id: true },
      });
      await tx.reportUpdate.create({
        data: {
          reportId: created.id,
          actorId: user.id,
          fromStatus: null,
          toStatus: 'PENDING',
          note: null,
          attachments: {
            create: stored.map((image) => ({
              originalName: image.originalName,
              storedName: image.storedName,
              mimeType: image.mimeType,
              sizeBytes: image.sizeBytes,
            })),
          },
        },
      });
      return created.id;
    });
  } catch (error) {
    await removeStoredFiles(storedNames, uploadDir).catch(() => {});
    throw error;
  }

  return getReportDetail({ user, reportId });
}
