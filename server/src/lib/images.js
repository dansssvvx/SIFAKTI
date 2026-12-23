import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError } from './errors.js';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);

export function detectImage(buffer) {
  if (!buffer || buffer.length < 3) return null;
  if (buffer.length >= PNG_SIGNATURE.length && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { mimeType: 'image/png', extension: '.png' };
  }
  if (buffer.length >= 3 && buffer.subarray(0, 3).equals(JPEG_SIGNATURE)) {
    return { mimeType: 'image/jpeg', extension: '.jpg' };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: '.webp' };
  }
  return null;
}

export async function validateAndStoreImages(files, { min = 0, max = 3 } = {}, uploadDir) {
  const list = Array.isArray(files) ? files : [];
  if (list.length < min) {
    throw new AppError(400, 'VALIDATION_ERROR', `Minimal ${min} foto harus diunggah`, {
      field: 'photos',
    });
  }
  if (list.length > max) {
    throw new AppError(400, 'VALIDATION_ERROR', `Maksimal ${max} foto dapat diunggah`, {
      field: 'photos',
    });
  }

  const prepared = list.map((file) => {
    const detected = detectImage(file.buffer);
    if (!detected) {
      throw new AppError(
        415,
        'UNSUPPORTED_FILE_TYPE',
        'Format foto tidak didukung. Gunakan JPEG, PNG, atau WebP.',
        { field: 'photos' },
      );
    }
    return {
      originalName: String(file.originalname || 'foto').slice(0, 255),
      storedName: `${randomUUID()}${detected.extension}`,
      mimeType: detected.mimeType,
      sizeBytes: file.buffer.length,
      buffer: file.buffer,
    };
  });

  await fs.mkdir(uploadDir, { recursive: true });
  const written = [];
  try {
    for (const image of prepared) {
      await fs.writeFile(path.join(uploadDir, image.storedName), image.buffer);
      written.push(image.storedName);
    }
  } catch (error) {
    await removeStoredFiles(written, uploadDir).catch(() => {});
    throw error;
  }

  return prepared.map(({ buffer, ...metadata }) => metadata);
}

export async function removeStoredFiles(storedNames, uploadDir) {
  await Promise.all(
    storedNames.map(async (storedName) => {
      try {
        await fs.unlink(path.join(uploadDir, storedName));
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error;
      }
    }),
  );
}
