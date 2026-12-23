import { AppError } from '../../lib/errors.js';

export function getReportScopeWhere(user) {
  if (user.role === 'STUDENT') {
    return { reporterId: user.id };
  }
  if (user.role === 'OFFICER') {
    return { assignment: { is: { officerId: user.id } } };
  }
  return {};
}

export function canViewReport(user, report) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'STUDENT') return report.reporterId === user.id;
  if (user.role === 'OFFICER') return report.assignment?.officerId === user.id;
  return false;
}

export function assertCanViewReport(user, report) {
  if (!report || !canViewReport(user, report)) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Laporan tidak ditemukan');
  }
}
