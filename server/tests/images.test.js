import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { detectImage } from '../src/lib/images.js';
import { prisma } from '../src/lib/prisma.js';
import { TEST_PASSWORD, makeUser } from './helpers/factories.js';
import { apiClient, startTestServer } from './helpers/api.js';
import {
  JPEG_BYTES,
  PNG_BYTES,
  WEBP_BYTES,
  createReport,
  imageFile,
} from './helpers/reports.js';
import { resetDatabase } from './helpers/db.js';

describe('image signature detection', () => {
  it('detects PNG, JPEG, and WebP magic bytes', () => {
    expect(detectImage(PNG_BYTES)).toEqual({ mimeType: 'image/png', extension: '.png' });
    expect(detectImage(JPEG_BYTES)).toEqual({ mimeType: 'image/jpeg', extension: '.jpg' });
    expect(detectImage(WEBP_BYTES)).toEqual({ mimeType: 'image/webp', extension: '.webp' });
  });

  it('rejects text bytes and unknown signatures', () => {
    expect(detectImage(Buffer.from('bukan gambar sama sekali'))).toBeNull();
    expect(detectImage(Buffer.from('RIFF1234WAVE'))).toBeNull();
    expect(detectImage(Buffer.alloc(0))).toBeNull();
  });
});

describe('image upload limits over HTTP', () => {
  let server;
  let uploadDir;
  let client;

  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-images-'));
    server = await startTestServer({ uploadDir });
  });

  beforeEach(async () => {
    await resetDatabase();
    for (const entry of await fs.readdir(uploadDir)) {
      await fs.unlink(path.join(uploadDir, entry));
    }
    const student = await makeUser();
    client = apiClient(server.baseUrl);
    await client.post('/api/auth/login', { email: student.email, password: TEST_PASSWORD });
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
    await fs.rm(uploadDir, { recursive: true, force: true });
  });

  it('rejects text bytes named image/png with 415 and stores nothing', async () => {
    const response = await createReport(client, {
      photos: [imageFile({ bytes: Buffer.from('teks biasa'), name: 'palsu.png', type: 'image/png' })],
    });

    expect(response.status).toBe(415);
    expect(response.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    expect(await fs.readdir(uploadDir)).toHaveLength(0);
    expect(await prisma.report.count()).toBe(0);
  });

  it('rejects an image over 5 MB with 413 and stores nothing', async () => {
    const bytes = Buffer.alloc(5 * 1024 * 1024 + 1);
    PNG_BYTES.copy(bytes);

    const response = await createReport(client, {
      photos: [imageFile({ bytes, name: 'besar.png', type: 'image/png' })],
    });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('FILE_TOO_LARGE');
    expect(await fs.readdir(uploadDir)).toHaveLength(0);
    expect(await prisma.report.count()).toBe(0);
  });
});
