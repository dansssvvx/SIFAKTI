import { prisma } from '../../lib/prisma.js';
import { getReportScopeWhere } from '../reports/report.policy.js';
import { REPORT_STATUSES } from '../reports/report.validation.js';

export async function getDashboard({ user }) {
  const where = getReportScopeWhere(user);
  const [statusRows, categoryRows] = await Promise.all([
    prisma.report.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.report.groupBy({ by: ['categoryId'], where, _count: { _all: true } }),
  ]);

  const countByStatus = new Map(statusRows.map((row) => [row.status, row._count._all]));
  const countOf = (status) => countByStatus.get(status) ?? 0;
  const byStatus = REPORT_STATUSES.map((status) => ({ status, count: countOf(status) }));
  const counts = {
    total: byStatus.reduce((sum, row) => sum + row.count, 0),
    pending: countOf('PENDING'),
    inProgress: countOf('VERIFIED') + countOf('ASSIGNED') + countOf('IN_PROGRESS'),
    completed: countOf('COMPLETED'),
    rejected: countOf('REJECTED'),
  };

  let byCategory = [];
  if (categoryRows.length > 0) {
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryRows.map((row) => row.categoryId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(categories.map((category) => [category.id, category.name]));
    byCategory = categoryRows
      .map((row) => ({
        categoryId: row.categoryId,
        categoryName: nameById.get(row.categoryId) ?? '',
        count: row._count._all,
      }))
      .sort(
        (a, b) => b.count - a.count || a.categoryName.localeCompare(b.categoryName),
      );
  }

  return { counts, byStatus, byCategory };
}
