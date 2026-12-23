import { randomUUID } from 'node:crypto';
import { prisma } from '../../src/lib/prisma.js';
import { hashPassword } from '../../src/lib/password.js';

export const TEST_PASSWORD = 'Password123!';

export async function makeUser({ role = 'STUDENT', isActive = true, name } = {}) {
  const token = randomUUID();
  return prisma.user.create({
    data: {
      name: name ?? `User ${token.slice(0, 8)}`,
      email: `${role.toLowerCase()}-${token}@sifakti.test`,
      passwordHash: await hashPassword(TEST_PASSWORD),
      role,
      isActive,
    },
  });
}

export async function makeCategory({ name } = {}) {
  return prisma.category.create({
    data: { name: name ?? `Kategori ${randomUUID()}` },
  });
}

export async function makeLocation({ name, building = 'Gedung Uji' } = {}) {
  return prisma.location.create({
    data: { name: name ?? `Ruang ${randomUUID()}`, building },
  });
}

export async function makeReport({ reporterId, categoryId, locationId, status = 'PENDING' }) {
  return prisma.report.create({
    data: {
      title: `Laporan ${randomUUID().slice(0, 8)}`,
      description: 'Deskripsi kerusakan fasilitas untuk pengujian.',
      status,
      reporterId,
      categoryId,
      locationId,
    },
  });
}
