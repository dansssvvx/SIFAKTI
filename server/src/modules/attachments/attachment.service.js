import path from 'node:path';
import fs from 'node:fs/promises';
import { parseId } from '../../lib/validation.js';
import { AppError } from '../../lib/errors.js';
import { assertCanViewReport } from '../reports/report.policy.js';
import { prisma } from '../../lib/prisma.js';

export async function getAttachmentForUser({ user, attachmentId }) {
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    select: {
      id: true,
      originalName: true,
      storedName: true,
      mimeType: true,
      sizeBytes: true,
      reportUpdate: {
        select: {
          report: {
            select: {
              reporterId: true,
              assignment: { select: { officerId: true } },
            },
          },
        },
      },
    },
  });
  if (!attachment) {
    throw new AppError(404, 'NOT_FOUND', 'Lampiran tidak ditemukan');
  }
  assertCanViewReport(user, attachment.reportUpdate.report);
  return attachment;
}

function sanitizeFilename(name) {
  const cleaned = String(name || 'lampiran')
    .replace(/[\r\n"\\/]/g, '_')
    .trim();
  return cleaned.slice(0, 150) || 'lampiran';
}

export async function sendAttachmentFile({ req, res, attachmentId }) {
  const attachment = await getAttachmentForUser({ user: req.user, attachmentId });
  const uploadDir = path.resolve(req.app.locals.uploadDir);
  const absolutePath = path.resolve(uploadDir, attachment.storedName);
  if (!absolutePath.startsWith(`${uploadDir}${path.sep}`)) {
    throw new AppError(404, 'NOT_FOUND', 'Berkas lampiran tidak ditemukan');
  }
  try {
    await fs.access(absolutePath);
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') {
      throw new AppError(404, 'NOT_FOUND', 'Berkas lampiran tidak ditemukan');
    }
    throw error;
  }

  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${sanitizeFilename(attachment.originalName)}"`,
  );
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(attachment.storedName, { root: uploadDir, cacheControl: false });
}

export function parseAttachmentId(req) {
  return parseId(req.params.id);
}
