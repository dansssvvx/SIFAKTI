<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { auth } from '../../stores/auth.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import StatusBadge from '../../components/ui/StatusBadge.vue';
import ReportTimeline from '../../components/reports/ReportTimeline.vue';
import StatusStepper from '../../components/reports/StatusStepper.vue';

const route = useRoute();

const report = ref(null);
const loading = ref(true);
const error = ref('');
const notFound = ref(false);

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

        <template v-if="user?.role === 'ADMIN'">
          <!-- Aksi admin ditambahkan pada tugas monitoring admin. -->
        </template>
        <template v-if="user?.role === 'OFFICER'">
          <!-- Aksi petugas ditambahkan pada tugas penanganan petugas. -->
        </template>
        <template v-if="user?.role === 'STUDENT'">
          <!-- Form umpan balik ditambahkan pada tugas umpan balik mahasiswa. -->
        </template>
      </div>
    </div>
  </div>
</template>
