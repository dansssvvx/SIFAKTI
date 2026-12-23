<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import PaginationBar from '../../components/ui/PaginationBar.vue';
import StatusBadge from '../../components/ui/StatusBadge.vue';
import StatCard from '../../components/dashboard/StatCard.vue';

const LIMIT = 10;
const STATUS_TABS = [
  { value: '', label: 'Semua tugas' },
  { value: 'ASSIGNED', label: 'Ditugaskan' },
  { value: 'IN_PROGRESS', label: 'Sedang ditangani' },
  { value: 'COMPLETED', label: 'Selesai' },
];

const dashboard = ref(null);
const reports = ref([]);
const meta = ref({ page: 1, limit: LIMIT, total: 0, totalPages: 0 });
const page = ref(1);
const statusFilter = ref('');
const loading = ref(true);
const error = ref('');

const countsByStatus = computed(() => {
  const map = {};
  for (const row of dashboard.value?.byStatus ?? []) {
    map[row.status] = row.count;
  }
  return map;
});

const summaryCards = computed(() => [
  {
    label: 'Ditugaskan',
    value: countsByStatus.value.ASSIGNED ?? 0,
    tone: 'primary',
    icon: 'users',
  },
  {
    label: 'Sedang ditangani',
    value: countsByStatus.value.IN_PROGRESS ?? 0,
    tone: 'info',
    icon: 'play',
  },
  {
    label: 'Selesai',
    value: countsByStatus.value.COMPLETED ?? 0,
    tone: 'success',
    icon: 'check',
  },
]);

function buildQuery() {
  const params = new URLSearchParams({
    page: String(page.value),
    limit: String(LIMIT),
  });
  if (statusFilter.value) params.set('status', statusFilter.value);
  return params.toString();
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [dashboardData, reportData] = await Promise.all([
      api('/dashboard'),
      api(`/reports?${buildQuery()}`),
    ]);
    dashboard.value = dashboardData;
    reports.value = reportData?.data ?? [];
    meta.value = reportData?.meta ?? {
      page: page.value,
      limit: LIMIT,
      total: 0,
      totalPages: 0,
    };
  } catch (err) {
    error.value = err.message || 'Gagal memuat daftar tugas.';
  } finally {
    loading.value = false;
  }
}

function applyStatus(value) {
  if (statusFilter.value === value) return;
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
      title="Tugas Saya"
      subtitle="Daftar laporan kerusakan fasilitas yang ditugaskan kepada Anda."
    />

    <div v-if="error && !loading" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat tugas">{{ error }}</BaseAlert>
      <div>
        <button type="button" class="btn btn-secondary" @click="load">Coba lagi</button>
      </div>
    </div>

    <template v-else>
      <div class="stat-grid officer-stat-grid" aria-label="Ringkasan tugas">
        <StatCard
          v-for="card in summaryCards"
          :key="card.label"
          :label="card.label"
          :value="card.value"
          :tone="card.tone"
          :icon="card.icon"
        />
      </div>

      <div class="card task-filter-bar">
        <div class="task-tabs" role="group" aria-label="Filter status tugas">
          <button
            v-for="tab in STATUS_TABS"
            :key="tab.value || 'all'"
            type="button"
            class="task-tab"
            :class="{ 'is-active': statusFilter === tab.value }"
            :aria-pressed="statusFilter === tab.value ? 'true' : 'false'"
            :disabled="loading"
            @click="applyStatus(tab.value)"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <div v-if="loading" class="card loading-state" role="status">
        Memuat tugas...
      </div>

      <template v-else>
        <div v-if="reports.length === 0" class="card">
          <EmptyState
            title="Belum ada tugas"
            :description="
              statusFilter
                ? 'Tidak ada tugas yang sesuai dengan status yang dipilih.'
                : 'Belum ada laporan yang ditugaskan kepada Anda.'
            "
            icon="list"
          />
        </div>

        <template v-else>
          <div class="table-wrap officer-tasks-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Judul</th>
                  <th scope="col">Pelapor</th>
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
                  <td>{{ report.reporter?.name ?? '-' }}</td>
                  <td>
                    {{ report.location?.name ?? '-' }}
                    <span v-if="report.location?.building" class="muted">
                      &mdash; {{ report.location.building }}
                    </span>
                  </td>
                  <td><StatusBadge :status="report.status" /></td>
                  <td class="nowrap">{{ formatDateTime(report.createdAt) }}</td>
                  <td>
                    <RouterLink
                      :to="`/laporan/${report.id}`"
                      class="btn btn-secondary btn-sm"
                    >
                      <BaseIcon name="list" :size="14" />
                      <span>Lihat tugas</span>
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
    </template>
  </div>
</template>
