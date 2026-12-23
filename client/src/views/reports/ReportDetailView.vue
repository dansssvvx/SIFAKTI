<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { auth } from '../../stores/auth.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import BaseModal from '../../components/ui/BaseModal.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import BaseTextarea from '../../components/ui/BaseTextarea.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import StatusBadge from '../../components/ui/StatusBadge.vue';
import PhotoUploader from '../../components/reports/PhotoUploader.vue';
import FeedbackForm from '../../components/reports/FeedbackForm.vue';
import ReportTimeline from '../../components/reports/ReportTimeline.vue';
import StatusStepper from '../../components/reports/StatusStepper.vue';

const route = useRoute();

const report = ref(null);
const loading = ref(true);
const error = ref('');
const notFound = ref(false);

const successMessage = ref('');
const actionModal = ref(null);
const actionSubmitting = ref(false);
const modalError = ref('');

const verifyNote = ref('');
const rejectReason = ref('');
const rejectReasonError = ref('');
const assignNote = ref('');
const officerId = ref('');
const officers = ref([]);
const officersLoading = ref(false);
const officersError = ref('');
const officerNote = ref('');
const officerPhotos = ref([]);
const officerNoteError = ref('');
const officerPhotosError = ref('');

const user = computed(() => auth.state.user);
const backTarget = computed(() => {
  if (user.value?.role === 'OFFICER') return '/petugas';
  if (user.value?.role === 'ADMIN') return '/admin';
  return '/mahasiswa';
});
const backLabel = computed(() => {
  if (user.value?.role === 'OFFICER') return 'Kembali ke daftar tugas';
  if (user.value?.role === 'ADMIN') return 'Kembali ke dashboard';
  return 'Kembali ke beranda';
});
const canEdit = computed(
  () =>
    user.value?.id === report.value?.reporter?.id &&
    report.value?.status === 'PENDING',
);
const locationText = computed(() => {
  const location = report.value?.location;
  if (!location) return '-';
  const base = `${location.name} — ${location.building}`;
  return location.floor ? `${base}, Lantai ${location.floor}` : base;
});
const officerOptions = computed(() =>
  officers.value.map((officer) => ({
    value: String(officer.id),
    label: officer.name,
  })),
);
const isAssignedOfficer = computed(
  () =>
    user.value?.role === 'OFFICER' &&
    report.value?.assignment?.officerId === user.value?.id,
);

async function load() {
  loading.value = true;
  error.value = '';
  notFound.value = false;
  report.value = null;
  try {
    const data = await api(`/reports/${route.params.id}`);
    report.value = data.report;
  } catch (err) {
    if (err.status === 404) {
      notFound.value = true;
    } else {
      error.value = err.message || 'Gagal memuat detail laporan.';
    }
  } finally {
    loading.value = false;
  }
}

function resetModalState() {
  modalError.value = '';
  rejectReasonError.value = '';
  officersError.value = '';
  officerNoteError.value = '';
  officerPhotosError.value = '';
}

function openVerify() {
  successMessage.value = '';
  verifyNote.value = '';
  resetModalState();
  actionModal.value = 'verify';
}

function openReject() {
  successMessage.value = '';
  rejectReason.value = '';
  resetModalState();
  actionModal.value = 'reject';
}

async function loadOfficers() {
  officersLoading.value = true;
  officersError.value = '';
  officers.value = [];
  try {
    const data = await api('/users?role=OFFICER&isActive=true&limit=50');
    officers.value = data?.data ?? [];
  } catch (err) {
    officers.value = [];
    officersError.value = err.message || 'Gagal memuat daftar petugas.';
  } finally {
    officersLoading.value = false;
  }
}

function openAssign() {
  successMessage.value = '';
  officerId.value = '';
  assignNote.value = '';
  resetModalState();
  actionModal.value = 'assign';
  loadOfficers();
}

function openOfficerAction(type) {
  successMessage.value = '';
  officerNote.value = '';
  officerPhotos.value = [];
  resetModalState();
  actionModal.value = type;
}

function closeModal() {
  if (actionSubmitting.value) return;
  actionModal.value = null;
  resetModalState();
}

function handleOfficerNoteInput(value) {
  officerNote.value = value;
  officerNoteError.value = '';
}

function handleOfficerPhotos(files) {
  officerPhotos.value = files;
  officerPhotosError.value = '';
}

async function submitOfficerAction(type) {
  if (actionSubmitting.value || !report.value) return;
  modalError.value = '';
  officerNoteError.value = '';
  officerPhotosError.value = '';

  const note = officerNote.value.trim();
  const photos = officerPhotos.value ?? [];
  const errors = {};

  if (note.length > 1000) {
    errors.note = 'Catatan maksimal 1000 karakter.';
  }
  if (type === 'start') {
    if (photos.length > 3) errors.photos = 'Foto progres maksimal 3 foto.';
  } else {
    if (note.length < 10) {
      errors.note = 'Catatan penyelesaian minimal 10 karakter.';
    }
    if (photos.length < 1) {
      errors.photos = 'Foto hasil penanganan minimal 1 foto.';
    } else if (photos.length > 3) {
      errors.photos = 'Foto hasil penanganan maksimal 3 foto.';
    }
  }

  officerNoteError.value = errors.note ?? '';
  officerPhotosError.value = errors.photos ?? '';
  if (Object.keys(errors).length > 0) return;

  const payload = new FormData();
  if (note) payload.append('note', note);
  for (const photo of photos) payload.append('photos', photo);

  actionSubmitting.value = true;
  try {
    await api(`/reports/${report.value.id}/${type}`, {
      method: 'POST',
      form: payload,
    });
    actionModal.value = null;
    officerNote.value = '';
    officerPhotos.value = [];
    successMessage.value =
      type === 'start'
        ? 'Penanganan laporan berhasil dimulai.'
        : 'Laporan berhasil ditandai selesai.';
    await load();
  } catch (err) {
    modalError.value = err.message || 'Permintaan gagal diproses.';
    const field = err.details?.field;
    if (field === 'note') officerNoteError.value = err.message;
    if (field === 'photos') officerPhotosError.value = err.message;
  } finally {
    actionSubmitting.value = false;
  }
}

function handleModalOpen(open) {
  if (!open) closeModal();
}

function handleRejectInput(value) {
  rejectReason.value = value;
  if (rejectReasonError.value && value.trim().length >= 10) {
    rejectReasonError.value = '';
  }
}

async function submitAction(path, body, successText, handleFieldError) {
  if (actionSubmitting.value || !report.value) return;
  actionSubmitting.value = true;
  modalError.value = '';
  try {
    await api(`/reports/${report.value.id}/${path}`, { method: 'POST', body });
    actionModal.value = null;
    successMessage.value = successText;
    await load();
  } catch (err) {
    modalError.value = err.message || 'Permintaan gagal diproses.';
    handleFieldError?.(err);
  } finally {
    actionSubmitting.value = false;
  }
}

function submitVerify() {
  return submitAction(
    'verify',
    { note: verifyNote.value.trim() || undefined },
    'Laporan berhasil diverifikasi.',
  );
}

function submitReject() {
  const reason = rejectReason.value.trim();
  if (reason.length < 10) {
    rejectReasonError.value = 'Alasan penolakan minimal 10 karakter.';
    return undefined;
  }
  rejectReasonError.value = '';
  return submitAction(
    'reject',
    { reason },
    'Laporan berhasil ditolak.',
    (err) => {
      if (err.details?.field === 'reason') {
        rejectReasonError.value = err.message;
      }
    },
  );
}

function submitAssign() {
  if (!officerId.value || officers.value.length === 0) return undefined;
  return submitAction(
    'assign',
    {
      officerId: Number(officerId.value),
      note: assignNote.value.trim() || undefined,
    },
    'Petugas berhasil ditugaskan.',
  );
}

function handleFeedbackSubmitted(feedback) {
  if (report.value) {
    report.value = { ...report.value, feedback };
  }
  successMessage.value = 'Terima kasih, penilaian Anda berhasil dikirim.';
}

watch(() => route.params.id, load, { immediate: true });
</script>

<template>
  <div v-if="loading" class="page">
    <div class="card loading-state" role="status">Memuat laporan...</div>
  </div>

  <div v-else-if="notFound" class="page">
    <div class="card empty-state">
      <span class="empty-state-icon" aria-hidden="true">
        <BaseIcon name="alert" :size="22" />
      </span>
      <h1 class="page-title">Laporan tidak ditemukan</h1>
      <p class="muted">
        Laporan yang Anda cari tidak tersedia atau tidak termasuk dalam akses Anda.
      </p>
      <RouterLink :to="backTarget" class="btn btn-secondary">{{ backLabel }}</RouterLink>
    </div>
  </div>

  <div v-else-if="error" class="page">
    <BaseAlert tone="danger" title="Gagal memuat laporan">{{ error }}</BaseAlert>
    <div class="inline">
      <BaseButton variant="secondary" @click="load">Coba lagi</BaseButton>
      <RouterLink :to="backTarget" class="btn btn-ghost">{{ backLabel }}</RouterLink>
    </div>
  </div>

  <div v-else-if="report" class="page">
    <div class="inline">
      <RouterLink :to="backTarget" class="back-link">
        <BaseIcon name="arrow-left" :size="16" />
        <span>{{ backLabel }}</span>
      </RouterLink>
    </div>

    <PageHeader :title="report.title">
      <template #meta>
        <div class="inline detail-meta">
          <StatusBadge :status="report.status" />
          <span class="muted text-small">
            Dilaporkan {{ formatDateTime(report.createdAt) }}
          </span>
        </div>
      </template>
      <template v-if="canEdit" #actions>
        <RouterLink
          :to="`/mahasiswa/laporan/${report.id}/edit`"
          class="btn btn-secondary"
        >
          <BaseIcon name="edit" :size="16" />
          <span>Ubah laporan</span>
        </RouterLink>
      </template>
    </PageHeader>

    <BaseAlert
      v-if="successMessage"
      tone="success"
      title="Berhasil"
      dismissible
      @dismiss="successMessage = ''"
    >
      {{ successMessage }}
    </BaseAlert>

    <div class="detail-grid">
      <div class="stack">
        <section class="card">
          <h2 class="card-title">Informasi laporan</h2>
          <p class="description-text">{{ report.description }}</p>
          <dl class="detail-list">
            <div class="detail-row">
              <dt>Kategori</dt>
              <dd>{{ report.category?.name ?? '-' }}</dd>
            </div>
            <div class="detail-row">
              <dt>Lokasi</dt>
              <dd>{{ locationText }}</dd>
            </div>
            <div class="detail-row">
              <dt>Pelapor</dt>
              <dd>{{ report.reporter?.name ?? '-' }}</dd>
            </div>
            <div class="detail-row">
              <dt>Petugas</dt>
              <dd>
                <span v-if="report.assignment?.officer">
                  {{ report.assignment.officer.name }}
                </span>
                <span v-else class="muted">Belum ditugaskan</span>
              </dd>
            </div>
            <div class="detail-row">
              <dt>Tanggal laporan</dt>
              <dd>
                <time :datetime="report.createdAt">
                  {{ formatDateTime(report.createdAt) }}
                </time>
              </dd>
            </div>
          </dl>
        </section>

        <section class="card">
          <h2 class="card-title">Riwayat dan timeline</h2>
          <ReportTimeline :updates="report.updates" />
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <h2 class="card-title">Status laporan</h2>
          <StatusStepper :status="report.status" />
        </section>

        <section v-if="user?.role === 'ADMIN'" class="card stack-sm action-card">
          <h2 class="card-title">Aksi laporan</h2>

          <template v-if="report.status === 'PENDING'">
            <p class="muted text-small action-hint">
              Verifikasi laporan agar dapat ditugaskan ke petugas, atau tolak dengan
              alasan yang jelas.
            </p>
            <div class="actions">
              <BaseButton variant="primary" @click="openVerify">
                <BaseIcon name="check" :size="16" />
                <span>Verifikasi</span>
              </BaseButton>
              <BaseButton variant="danger" @click="openReject">
                <BaseIcon name="close" :size="16" />
                <span>Tolak</span>
              </BaseButton>
            </div>
          </template>

          <template v-else-if="report.status === 'VERIFIED'">
            <p class="muted text-small action-hint">
              Pilih petugas aktif untuk menangani laporan ini.
            </p>
            <div class="actions">
              <BaseButton variant="primary" @click="openAssign">
                <BaseIcon name="users" :size="16" />
                <span>Tugaskan petugas</span>
              </BaseButton>
            </div>
          </template>

          <p v-else class="muted text-small action-hint">
            Tidak ada aksi yang tersedia untuk status laporan ini.
          </p>
        </section>

        <section v-if="isAssignedOfficer" class="card stack-sm action-card">
          <h2 class="card-title">Aksi penanganan</h2>

          <template v-if="report.status === 'ASSIGNED'">
            <p class="muted text-small action-hint">
              Mulai penanganan setelah memeriksa laporan. Anda dapat menambahkan catatan
              dan foto progres.
            </p>
            <div class="actions">
              <BaseButton variant="primary" @click="openOfficerAction('start')">
                <BaseIcon name="play" :size="16" />
                <span>Mulai penanganan</span>
              </BaseButton>
            </div>
          </template>

          <template v-else-if="report.status === 'IN_PROGRESS'">
            <p class="muted text-small action-hint">
              Tandai laporan selesai setelah kerusakan diperbaiki. Sertakan catatan dan
              minimal satu foto hasil penanganan.
            </p>
            <div class="actions">
              <BaseButton variant="primary" @click="openOfficerAction('complete')">
                <BaseIcon name="check" :size="16" />
                <span>Selesaikan penanganan</span>
              </BaseButton>
            </div>
          </template>

          <p v-else class="muted text-small action-hint">
            Tidak ada aksi yang tersedia untuk status laporan ini.
          </p>
        </section>

        <section
          v-if="user?.role === 'STUDENT' && report.status === 'COMPLETED'"
          class="card stack-sm feedback-card"
        >
          <template v-if="report.feedback">
            <h2 class="card-title">Penilaian Anda</h2>
            <div class="feedback-summary">
              <p class="feedback-rating">
                <span class="feedback-stars" aria-hidden="true">
                  <BaseIcon
                    v-for="star in 5"
                    :key="star"
                    name="star"
                    :size="18"
                    :class="{ 'star-muted': star > report.feedback.rating }"
                  />
                </span>
                <span class="feedback-score">
                  {{ report.feedback.rating }} dari 5
                </span>
              </p>
              <p v-if="report.feedback.comment" class="feedback-comment">
                {{ report.feedback.comment }}
              </p>
              <p class="muted text-small feedback-date">
                Dikirim {{ formatDateTime(report.feedback.createdAt) }}
              </p>
            </div>
          </template>

          <template v-else>
            <h2 class="card-title">Beri penilaian</h2>
            <p class="muted text-small action-hint">
              Bagaimana kualitas penanganan laporan ini? Penilaian tidak dapat diubah
              setelah dikirim.
            </p>
            <FeedbackForm :report-id="report.id" @submitted="handleFeedbackSubmitted" />
          </template>
        </section>
      </div>
    </div>

    <BaseModal
      :open="actionModal === 'verify'"
      title="Verifikasi laporan"
      @update:open="handleModalOpen"
    >
      <BaseAlert v-if="modalError" tone="danger" title="Gagal memverifikasi">
        {{ modalError }}
      </BaseAlert>
      <p class="muted text-small modal-note">
        Laporan akan diteruskan ke tahap penugasan petugas.
      </p>
      <BaseTextarea
        v-model="verifyNote"
        label="Catatan"
        placeholder="Tambahkan catatan verifikasi bila diperlukan."
        :rows="3"
        maxlength="1000"
        hint="Opsional, maksimal 1000 karakter."
        :disabled="actionSubmitting"
      />
      <template #footer>
        <BaseButton
          variant="secondary"
          :disabled="actionSubmitting"
          @click="closeModal"
        >
          Batal
        </BaseButton>
        <BaseButton
          variant="primary"
          :loading="actionSubmitting"
          @click="submitVerify"
        >
          Verifikasi laporan
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :open="actionModal === 'reject'"
      title="Tolak laporan"
      @update:open="handleModalOpen"
    >
      <BaseAlert v-if="modalError" tone="danger" title="Gagal menolak laporan">
        {{ modalError }}
      </BaseAlert>
      <p class="muted text-small modal-note">
        Penolakan bersifat final. Jelaskan alasan penolakan kepada pelapor.
      </p>
      <BaseTextarea
        :model-value="rejectReason"
        label="Alasan penolakan"
        placeholder="Contoh: Laporan duplikat dengan laporan lain."
        :rows="3"
        maxlength="1000"
        hint="Minimal 10 karakter, maksimal 1000 karakter."
        required
        :disabled="actionSubmitting"
        :error="rejectReasonError"
        @update:model-value="handleRejectInput"
      />
      <template #footer>
        <BaseButton
          variant="secondary"
          :disabled="actionSubmitting"
          @click="closeModal"
        >
          Batal
        </BaseButton>
        <BaseButton
          variant="danger"
          :loading="actionSubmitting"
          @click="submitReject"
        >
          Tolak laporan
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :open="actionModal === 'assign'"
      title="Tugaskan petugas"
      @update:open="handleModalOpen"
    >
      <BaseAlert v-if="modalError" tone="danger" title="Gagal menugaskan petugas">
        {{ modalError }}
      </BaseAlert>
      <p class="muted text-small modal-note">
        Laporan akan diteruskan kepada petugas yang dipilih untuk ditangani.
      </p>

      <p v-if="officersLoading" class="muted text-small" role="status">
        Memuat daftar petugas...
      </p>
      <template v-else-if="officersError">
        <BaseAlert tone="danger" title="Gagal memuat petugas">
          {{ officersError }}
        </BaseAlert>
        <div>
          <BaseButton
            variant="secondary"
            size="sm"
            :disabled="actionSubmitting"
            @click="loadOfficers"
          >
            Coba lagi
          </BaseButton>
        </div>
      </template>
      <BaseAlert
        v-else-if="officers.length === 0"
        tone="warning"
        title="Belum ada petugas aktif"
      >
        Belum ada petugas aktif yang dapat ditugaskan. Tambahkan atau aktifkan
        akun petugas terlebih dahulu.
      </BaseAlert>

      <BaseSelect
        v-model="officerId"
        label="Petugas"
        placeholder="Pilih petugas"
        :options="officerOptions"
        :disabled="
          actionSubmitting || officersLoading || officers.length === 0
        "
      />
      <BaseTextarea
        v-model="assignNote"
        label="Catatan"
        placeholder="Tambahkan instruksi atau catatan penugasan."
        :rows="3"
        maxlength="1000"
        hint="Opsional, maksimal 1000 karakter."
        :disabled="actionSubmitting"
      />
      <template #footer>
        <BaseButton
          variant="secondary"
          :disabled="actionSubmitting"
          @click="closeModal"
        >
          Batal
        </BaseButton>
        <BaseButton
          variant="primary"
          :loading="actionSubmitting"
          :disabled="
            officersLoading || officers.length === 0 || !officerId
          "
          @click="submitAssign"
        >
          Tugaskan
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :open="actionModal === 'start'"
      title="Mulai penanganan"
      @update:open="handleModalOpen"
    >
      <BaseAlert v-if="modalError" tone="danger" title="Gagal memulai penanganan">
        {{ modalError }}
      </BaseAlert>
      <p class="muted text-small modal-note">
        Status laporan akan berubah menjadi Sedang ditangani.
      </p>
      <BaseTextarea
        :model-value="officerNote"
        label="Catatan"
        placeholder="Tambahkan catatan awal penanganan bila diperlukan."
        :rows="3"
        maxlength="1000"
        hint="Opsional, maksimal 1000 karakter."
        :disabled="actionSubmitting"
        :error="officerNoteError"
        @update:model-value="handleOfficerNoteInput"
      />
      <PhotoUploader
        :model-value="officerPhotos"
        :min="0"
        :max="3"
        label="Foto progres (opsional)"
        hint="Opsional, maksimal 3 foto. Format JPEG, PNG, atau WebP, maksimal 5 MB per foto."
        @update:model-value="handleOfficerPhotos"
      />
      <p v-if="officerPhotosError" class="field-error">{{ officerPhotosError }}</p>
      <template #footer>
        <BaseButton
          variant="secondary"
          :disabled="actionSubmitting"
          @click="closeModal"
        >
          Batal
        </BaseButton>
        <BaseButton
          variant="primary"
          :loading="actionSubmitting"
          @click="submitOfficerAction('start')"
        >
          Mulai sekarang
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :open="actionModal === 'complete'"
      title="Selesaikan penanganan"
      @update:open="handleModalOpen"
    >
      <BaseAlert v-if="modalError" tone="danger" title="Gagal menyelesaikan penanganan">
        {{ modalError }}
      </BaseAlert>
      <p class="muted text-small modal-note">
        Status laporan akan berubah menjadi Selesai dan tidak dapat diubah kembali.
      </p>
      <BaseTextarea
        :model-value="officerNote"
        label="Catatan penyelesaian"
        placeholder="Jelaskan pekerjaan penanganan yang telah dilakukan."
        :rows="3"
        maxlength="1000"
        hint="Minimal 10 karakter, maksimal 1000 karakter."
        required
        :disabled="actionSubmitting"
        :error="officerNoteError"
        @update:model-value="handleOfficerNoteInput"
      />
      <PhotoUploader
        :model-value="officerPhotos"
        :min="1"
        :max="3"
        label="Foto hasil penanganan"
        hint="Minimal 1 foto, maksimal 3 foto. Format JPEG, PNG, atau WebP, maksimal 5 MB per foto."
        @update:model-value="handleOfficerPhotos"
      />
      <p v-if="officerPhotosError" class="field-error">{{ officerPhotosError }}</p>
      <template #footer>
        <BaseButton
          variant="secondary"
          :disabled="actionSubmitting"
          @click="closeModal"
        >
          Batal
        </BaseButton>
        <BaseButton
          variant="primary"
          :loading="actionSubmitting"
          @click="submitOfficerAction('complete')"
        >
          Tandai selesai
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
