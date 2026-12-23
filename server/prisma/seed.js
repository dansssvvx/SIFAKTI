import { pathToFileURL } from 'node:url';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

const PASSWORD = 'Password123!';

const USERS = [
  { email: 'admin@sifakti.test', name: 'Admin SIFAKTI', role: 'ADMIN' },
  { email: 'petugas1@sifakti.test', name: 'Petugas Satu', role: 'OFFICER' },
  { email: 'petugas2@sifakti.test', name: 'Petugas Dua', role: 'OFFICER' },
  { email: 'mahasiswa1@sifakti.test', name: 'Mahasiswa Satu', role: 'STUDENT' },
  { email: 'mahasiswa2@sifakti.test', name: 'Mahasiswa Dua', role: 'STUDENT' },
];

const CATEGORIES = [
  'Listrik',
  'Elektronik',
  'Perabot',
  'Kebersihan',
  'Struktur Bangunan',
  'Jaringan',
  'Pendingin Ruangan',
  'Keamanan',
];

const LOCATIONS = [
  { building: 'Gedung A', name: 'Ruang A101' },
  { building: 'Gedung A', name: 'Lab Jaringan' },
  { building: 'Gedung B', name: 'Ruang B201' },
  { building: 'Gedung B', name: 'Lab Komputer' },
  { building: 'Gedung C', name: 'Ruang C301' },
  { building: 'Gedung C', name: 'Aula' },
];

export async function seed(prismaClient = prisma) {
  const passwordHash = await hashPassword(PASSWORD);

  for (const user of USERS) {
    await prismaClient.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role, isActive: true, passwordHash },
      create: { ...user, isActive: true, passwordHash },
    });
  }

  for (const name of CATEGORIES) {
    await prismaClient.category.upsert({
      where: { name },
      update: { isActive: true },
      create: { name, isActive: true },
    });
  }

  for (const location of LOCATIONS) {
    await prismaClient.location.upsert({
      where: { building_name: location },
      update: { isActive: true },
      create: { ...location, isActive: true },
    });
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  try {
    await seed();
  } finally {
    await prisma.$disconnect();
  }
}
