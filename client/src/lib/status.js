export const STATUS_META = {
  PENDING: { label: 'Menunggu verifikasi', tone: 'warning' },
  VERIFIED: { label: 'Terverifikasi', tone: 'info' },
  REJECTED: { label: 'Ditolak', tone: 'danger' },
  ASSIGNED: { label: 'Ditugaskan', tone: 'primary' },
  IN_PROGRESS: { label: 'Sedang ditangani', tone: 'info' },
  COMPLETED: { label: 'Selesai', tone: 'success' },
};

export const STATUS_OPTIONS = Object.entries(STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export const ROLE_LABELS = {
  STUDENT: 'Mahasiswa',
  OFFICER: 'Petugas',
  ADMIN: 'Admin',
};

export function statusLabel(status) {
  return STATUS_META[status]?.label ?? status ?? '-';
}

export function statusTone(status) {
  return STATUS_META[status]?.tone ?? 'neutral';
}
