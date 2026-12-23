import { parseId } from '../../lib/validation.js';
import {
  assignReport,
  completeReport,
  createFeedback,
  createReport,
  getReportDetail,
  listReports,
  rejectReport,
  startReport,
  updateReport,
  verifyReport,
} from './report.service.js';

export function serializeReport(report) {
  return {
    ...report,
    updates: report.updates.map((update) => ({
      ...update,
      attachments: update.attachments.map(({ storedName, ...attachment }) => ({
        ...attachment,
        url: `/api/attachments/${attachment.id}/file`,
      })),
    })),
  };
}

export async function createReportController(req, res) {
  const { report } = await createReport({
    user: req.user,
    data: req.body,
    files: req.files,
    uploadDir: req.app.locals.uploadDir,
  });
  res.status(201).json({ report: serializeReport(report) });
}

export async function getReportDetailController(req, res) {
  const reportId = parseId(req.params.id);
  const { report } = await getReportDetail({ user: req.user, reportId });
  res.json({ report: serializeReport(report) });
}

export async function listReportsController(req, res) {
  res.json(await listReports({ user: req.user, query: req.query }));
}

export async function updateReportController(req, res) {
  const reportId = parseId(req.params.id);
  const { report } = await updateReport({ user: req.user, reportId, data: req.body });
  res.json({ report: serializeReport(report) });
}

export async function verifyReportController(req, res) {
  const reportId = parseId(req.params.id);
  const { report } = await verifyReport({ user: req.user, reportId, data: req.body });
  res.json({ report: serializeReport(report) });
}

export async function rejectReportController(req, res) {
  const reportId = parseId(req.params.id);
  const { report } = await rejectReport({ user: req.user, reportId, data: req.body });
  res.json({ report: serializeReport(report) });
}

export async function assignReportController(req, res) {
  const reportId = parseId(req.params.id);
  const { report } = await assignReport({ user: req.user, reportId, data: req.body });
  res.json({ report: serializeReport(report) });
}

export async function startReportController(req, res) {
  const reportId = parseId(req.params.id);
  const { report } = await startReport({
    user: req.user,
    reportId,
    data: req.body,
    files: req.files,
    uploadDir: req.app.locals.uploadDir,
  });
  res.json({ report: serializeReport(report) });
}

export async function completeReportController(req, res) {
  const reportId = parseId(req.params.id);
  const { report } = await completeReport({
    user: req.user,
    reportId,
    data: req.body,
    files: req.files,
    uploadDir: req.app.locals.uploadDir,
  });
  res.json({ report: serializeReport(report) });
}

export async function createFeedbackController(req, res) {
  const reportId = parseId(req.params.id);
  const { feedback } = await createFeedback({
    user: req.user,
    reportId,
    data: req.body,
  });
  res.status(201).json({ feedback });
}
