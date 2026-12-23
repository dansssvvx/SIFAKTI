import { prisma as defaultPrisma } from '../../src/lib/prisma.js';

export async function resetDatabase(client = defaultPrisma) {
  await client.attachment.deleteMany();
  await client.reportUpdate.deleteMany();
  await client.feedback.deleteMany();
  await client.assignment.deleteMany();
  await client.report.deleteMany();
  await client.user.deleteMany();
  await client.category.deleteMany();
  await client.location.deleteMany();
}
