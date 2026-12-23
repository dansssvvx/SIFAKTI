<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { STATUS_OPTIONS } from '../../lib/status.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import PaginationBar from '../../components/ui/PaginationBar.vue';
import StatusBadge from '../../components/ui/StatusBadge.vue';

const LIMIT = 10;

const reports = ref([]);
const categories = ref([]);
const locations = ref([]);
const meta = ref({ page: 1, limit: LIMIT, total: 0, totalPages: 0 });
const page = ref(1);
const draft = ref({ q: '', status: '', categoryId: '', locationId: '' });
const applied = ref({ q: '', status: '', categoryId: '', locationId: '' });
const loading = ref(true);
const error = ref('');

const hasActiveFilters = computed(() => {
  const filters = applied.value;
  return Boolean(
    filters.q.trim() || filters.status || filters.categoryId || filters.locationId,
  );
});

const categoryOptions = computed(() =>
  categories.value.map((category) => ({
    value: String(category.id),
    label: category.name,
  })),
);

const locationOptions = computed(() =>
  locations.value.map((location) => ({
    value: String(location.id),
    label: `${location.name} — ${location.building}`,
  })),
);

function buildQuery() {
  const params = new URLSearchParams({
    page: String(page.value),
    limit: String(LIMIT),
  });
  const filters = applied.value;
  const q = filters.q.trim();
  if (filters.status) params.set('status', filters.status);
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  if (filters.locationId) params.set('locationId', filters.locationId);
  if (q) params.set('q', q);
  return params.toString();
}

function applyReportData(data) {
  reports.value = data?.data ?? [];
  meta.value = data?.meta ?? {
    page: page.value,
    limit: LIMIT,
    total: 0,
    totalPages: 0,
  };
}

async function loadAll() {
  loading.value = true;
  error.value = '';
  try {
    const [categoryData, locationData, reportData] = await Promise.all([
      api('/categories'),
      api('/locations'),
      api(`/reports?${buildQuery()}`),
    ]);
    categories.value = categoryData?.data ?? [];
    locations.value = locationData?.data ?? [];
    applyReportData(reportData);
  } catch (err) {
    error.value = err.message || 'Gagal memuat daftar laporan.';
  } finally {
    loading.value = false;
  }
}

async function loadReports() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api(`/reports?${buildQuery()}`);
    applyReportData(data);
  } catch (err) {
    error.value = err.message || 'Gagal memuat daftar laporan.';
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  applied.value = { ...draft.value, q: draft.value.q.trim() };
  page.value = 1;
  loadReports();
}

function resetFilters() {
  draft.value = { q: '', status: '', categoryId: '', locationId: '' };
  applied.value = { q: '', status: '', categoryId: '', locationId: '' };
  page.value = 1;
  loadReports();
}

function changePage(next) {
  page.value = next;
  loadReports();
}

onMounted(loadAll);
</script>

<template>
  <div class="page">
    <PageHeader
      title="Laporan"
      subtitle="Pantau dan proses laporan kerusakan fasilitas kampus."
    />

    <form class="card filter-form" novalidate @submit.prevent="applyFilters">
      <BaseInput
        v-model="draft.q"
        label="Cari laporan"
        placeholder="Cari judul atau deskripsi laporan"
        type="search"
        :disabled="loading"
      />
      <BaseSelect
        v-model="draft.status"
        label="Status"
        placeholder="Semua status"
        :options="STATUS_OPTIONS"
        :disabled="loading"
      />
      <BaseSelect
        v-model="draft.categoryId"
        label="Kategori"
        placeholder="Semua kategori"
        :options="categoryOptions"
        :disabled="loading"
      />
      <BaseSelect
        v-model="draft.locationId"
        label="Lokasi"
        placeholder="Semua lokasi"
        :options="locationOptions"
        :disabled="loading"
      />
      <div class="filter-actions">
        <BaseButton type="submit" variant="primary" :loading="loading">
          Terapkan
        </BaseButton>
        <BaseButton
          type="button"
          variant="secondary"
          :disabled="loading"
          @click="resetFilters"
        >
          Reset
        </BaseButton>
      </div>
    </form>

    <div v-if="loading" class="card loading-state" role="status">
      Memuat laporan...
    </div>

    <div v-else-if="error" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat laporan">
        {{ error }}
      </BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="loadAll">Coba lagi</BaseButton>
      </div>
    </div>

    <template v-else>
      <div v-if="reports.length === 0" class="card">
        <EmptyState
          title="Belum ada laporan"
          :description="
            hasActiveFilters
              ? 'Tidak ada laporan yang sesuai dengan filter yang dipilih.'
              : 'Belum ada laporan kerusakan yang masuk.'
          "
          icon="list"
        />
      </div>

      <template v-else>
        <div class="table-wrap admin-reports-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Judul</th>
                <th scope="col">Pelapor</th>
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
                <td>{{ report.reporter?.name ?? '-' }}</td>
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
