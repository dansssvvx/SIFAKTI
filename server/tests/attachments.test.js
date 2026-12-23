import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers/db.js';
import { TEST_PASSWORD, makeUser } from './helpers/factories.js';
import { loginAs } from './helpers/auth.js';
import { apiClient, startTestServer } from './helpers/api.js';
import { PNG_BYTES, createReport } from './helpers/reports.js';

async function clearDir(dir) {
  for (const entry of await fs.readdir(dir)) {
    await fs.unlink(path.join(dir, entry));
  }
}

async function signIn(server, user) {
  const client = apiClient(server.baseUrl);
  await client.post('/api/auth/login', { email: user.email, password: TEST_PASSWORD });
  return client;
}

async function fetchAttachment(server, client, url) {
  const token = client.getCookie('sifakti_token');
  return fetch(`${server.baseUrl}${url}`, {
    headers: token ? { Cookie: `sifakti_token=${token}` } : {},
  });
}

describe('protected attachment serving', () => {
  let server;
  let uploadDir;
  let tempRoot;

  beforeAll(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'sifakti-attachments-'));
    uploadDir = path.join(tempRoot, 'lampiran bukti');
    await fs.mkdir(uploadDir);
    server = await startTestServer({ uploadDir });
  });

  beforeEach(async () => {
    await resetDatabase();
    await clearDir(uploadDir);
  });

  afterAll(async () => {
    await server.close();
    await prisma.$disconnect();
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  async function setupAttachment() {
    const owner = await makeUser({ role: 'STUDENT', name: 'Pemilik Lampiran' });
    const ownerClient = await signIn(server, owner);
    const created = await createReport(ownerClient);
    expect(created.status).toBe(201);
    const reportId = created.body.report.id;
    const attachment = created.body.report.updates[0].attachments[0];
    return { owner, ownerClient, reportId, attachment };
  }

  it('serves the stored image with safe headers to the owner, admin, and assigned officer only', async () => {
    const { ownerClient, reportId, attachment } = await setupAttachment();
    const stored = await prisma.attachment.findUnique({ where: { id: attachment.id } });

    const ownerResponse = await fetchAttachment(server, ownerClient, attachment.url);
    expect(ownerResponse.status).toBe(200);
    expect(ownerResponse.headers.get('content-type')).toContain('image/png');
    expect(ownerResponse.headers.get('cache-control')).toBe('private, no-store');
    expect(ownerResponse.headers.get('content-disposition')).toContain('inline');
    expect(ownerResponse.headers.get('content-disposition')).toContain('bukti.png');
    expect(Buffer.from(await ownerResponse.arrayBuffer()).equals(PNG_BYTES)).toBe(true);

    const admin = await makeUser({ role: 'ADMIN' });
    const adminClient = await signIn(server, admin);
    const adminResponse = await fetchAttachment(server, adminClient, attachment.url);
    expect(adminResponse.status).toBe(200);
    expect(Buffer.from(await adminResponse.arrayBuffer()).equals(PNG_BYTES)).toBe(true);

    const assignedOfficer = await makeUser({ role: 'OFFICER' });
    await prisma.assignment.create({
      data: { reportId, officerId: assignedOfficer.id, assignedById: admin.id },
    });
    const assignedClient = await signIn(server, assignedOfficer);
    const assignedResponse = await fetchAttachment(server, assignedClient, attachment.url);
    expect(assignedResponse.status).toBe(200);
    expect(Buffer.from(await assignedResponse.arrayBuffer()).equals(PNG_BYTES)).toBe(true);

    const otherStudent = await makeUser({ role: 'STUDENT' });
    const otherStudentClient = await signIn(server, otherStudent);
    const otherStudentResponse = await fetchAttachment(
      server,
      otherStudentClient,
      attachment.url,
    );
    expect(otherStudentResponse.status).toBe(404);
    expect(await otherStudentResponse.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Lampiran tidak ditemukan' },
    });

    const otherOfficer = await makeUser({ role: 'OFFICER' });
    const otherOfficerClient = await signIn(server, otherOfficer);
    const otherOfficerResponse = await fetchAttachment(server, otherOfficerClient, attachment.url);
    expect(otherOfficerResponse.status).toBe(404);
    expect(await otherOfficerResponse.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Lampiran tidak ditemukan' },
    });

    const anonymousResponse = await fetchAttachment(server, { getCookie: () => undefined }, attachment.url);
    expect(anonymousResponse.status).toBe(401);
    await anonymousResponse.arrayBuffer();

    expect(stored.storedName).toBeTruthy();
    expect(ownerClient.getCookie('sifakti_token')).toBeTruthy();
  });

  it('returns 404 for unknown attachments and missing files on disk', async () => {
    const { ownerClient, attachment } = await setupAttachment();
    const stored = await prisma.attachment.findUnique({ where: { id: attachment.id } });

    const unknown = await fetchAttachment(server, ownerClient, '/api/attachments/999999/file');
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Lampiran tidak ditemukan' },
    });

    await fs.unlink(path.join(uploadDir, stored.storedName));
    const missing = await fetchAttachment(server, ownerClient, attachment.url);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Lampiran tidak ditemukan' },
    });

    const listing = await fetchAttachment(server, ownerClient, '/api/attachments');
    expect(listing.status).toBe(404);
    await listing.arrayBuffer();

    const staticListing = await fetchAttachment(server, ownerClient, '/storage/uploads');
    expect(staticListing.status).toBe(404);
    await staticListing.arrayBuffer();
  });
});
