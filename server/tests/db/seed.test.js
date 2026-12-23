import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma.js';
import { seed } from '../../prisma/seed.js';
import { resetDatabase } from '../helpers/db.js';

describe('database seed', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('is idempotent when called twice', async () => {
    await seed();
    await seed();

    const [users, categories, locations] = await Promise.all([
      prisma.user.count(),
      prisma.category.count(),
      prisma.location.count(),
    ]);

    expect(users).toBe(5);
    expect(categories).toBe(8);
    expect(locations).toBe(6);
  });
});
