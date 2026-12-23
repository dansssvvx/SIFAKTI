<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { STATUS_OPTIONS } from '../../lib/status.js';
import { auth } from '../../stores/auth.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import PaginationBar from '../../components/ui/PaginationBar.vue';
import StatusBadge from '../../components/ui/StatusBadge.vue';

const name = computed(() => auth.state.user?.name || 'Mahasiswa');

const dashboard = ref(null);
const reports = ref([]);
const meta = ref({ page: 1, limit: 8, total: 0, totalPages: 0 });
const page = ref(1);
const statusFilter = ref('');
const loading = ref(true);
const error = ref('');

const counts = computed(() => ({
  total: 0,
  pending: 0,
  inProgress: 0,
  completed: 0,
  rejected: 0,
  ...(dashboard.value?.counts ?? {}),
}));

const summaryCards = computed(() => [
  { label: 'Total', value: counts.value.total, tone: 'neutral' },
  { label: 'Menunggu verifikasi', value: counts.value.pending, tone: 'warning' },
  { label: 'Sedang diproses', value: counts.value.inProgress, tone: 'info' },
  { label: 'Selesai', value: counts.value.completed, tone: 'success' },
  { label: 'Ditolak', value: counts.value.rejected, tone: 'danger' },
]);

async function load() {
  loading.value = true;
  error.value = '';
  const params = new URLSearchParams({
    page: String(page.value),
    limit: '8',
  });
  if (statusFilter.value) params.set('status', statusFilter.value);

  try {
    const [dashboardData, reportData] = await Promise.all([
      api('/dashboard'),
      api(`/reports?${params.toString()}`),
    ]);
    dashboard.value = dashboardData;
    reports.value = reportData?.data ?? [];
    meta.value = reportData?.meta ?? { page: page.value, limit: 8, total: 0, totalPages: 0 };
  } catch (err) {
    error.value = err.message || 'Gagal memuat laporan.';
  } finally {
    loading.value = false;
  }
}

function applyStatusFilter(value) {
  statusFilter.value = value;
  page.value = 1;
  load();
}

function changePage(next) {
  page.value = next;
  load();
}

onMounted(load);
</script>

<template>
  <div class="page">
    <PageHeader
      :title="`Halo, ${name}`"
      subtitle="Pantau laporan kerusakan fasilitas kampus Anda."
    >
      <template #actions>
        <RouterLink to="/mahasiswa/laporan/baru" class="btn btn-primary">
          <BaseIcon name="plus" :size="18" />
          <span>Buat laporan</span>
        </RouterLink>
      </template>
    </PageHeader>

    <div v-if="error && !loading" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat data">{{ error }}</BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="load">Coba lagi</BaseButton>
      </div>
    </div>

    <template v-else>
      <div class="stat-grid" aria-label="Ringkasan laporan">
        <div
          v-for="card in summaryCards"
          :key="card.label"
          class="stat-card"
          :class="`stat-${card.tone}`"
        >
          <span class="stat-label">{{ card.label }}</span>
          <strong class="stat-value">{{ card.value }}</strong>
        </div>
      </div>

      <div class="card toolbar">
        <div class="toolbar-field">
          <BaseSelect
            :model-value="statusFilter"
            label="Filter status"
            placeholder="Semua status"
            :options="STATUS_OPTIONS"
            :disabled="loading"
            @update:model-value="applyStatusFilter"
          />
        </div>
      </div>

      <div v-if="loading" class="card loading-state" role="status">
        Memuat laporan...
      </div>

      <template v-else>
        <div v-if="reports.length === 0" class="card">
          <EmptyState
            title="Belum ada laporan"
            :description="
              statusFilter
                ? 'Tidak ada laporan milik Anda dengan status tersebut.'
                : 'Laporkan kerusakan fasilitas pertama Anda melalui tombol Buat laporan.'
            "
            icon="list"
          />
        </div>

        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Judul</th>
                <th scope="col">Kategori</th>
                <th scope="col">Lokasi</th>
                <th scope="col">Status</th>
                <th scope="col">Tanggal</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="report in reports" :key="report.id">
                <td>
                  <span class="table-title">{{ report.title }}</span>
                </td>
                <td>{{ report.category?.name ?? '-' }}</td>
                <td>
                  {{ report.location?.name ?? '-' }}
                  <span v-if="report.location?.building" class="muted">
                    — {{ report.location.building }}
                  </span>
                </td>
                <td><StatusBadge :status="report.status" /></td>
                <td class="nowrap">{{ formatDateTime(report.createdAt) }}</td>
                <td>
                  <RouterLink
                    :to="`/laporan/${report.id}`"
                    class="btn btn-secondary btn-sm"
                  >
                    Lihat detail
                  </RouterLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <PaginationBar
          :page="meta.page"
          :total-pages="meta.totalPages"
          :total="meta.total"
          @update:page="changePage"
        />
      </template>
    </template>
  </div>
</template>
