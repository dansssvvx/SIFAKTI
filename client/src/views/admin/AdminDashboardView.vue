<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../../lib/api.js';
import { statusLabel, statusTone } from '../../lib/status.js';
import BarChart from '../../components/dashboard/BarChart.vue';
import StatCard from '../../components/dashboard/StatCard.vue';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import PageHeader from '../../components/ui/PageHeader.vue';

const dashboard = ref(null);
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

const isEmpty = computed(() => counts.value.total === 0);

const cards = computed(() => [
  {
    label: 'Total laporan',
    value: counts.value.total,
    tone: 'neutral',
    icon: 'dashboard',
  },
  {
    label: 'Menunggu verifikasi',
    value: counts.value.pending,
    tone: 'warning',
    icon: 'clock',
  },
  {
    label: 'Sedang diproses',
    value: counts.value.inProgress,
    tone: 'info',
    icon: 'play',
  },
  {
    label: 'Selesai',
    value: counts.value.completed,
    tone: 'success',
    icon: 'check',
  },
  {
    label: 'Ditolak',
    value: counts.value.rejected,
    tone: 'danger',
    icon: 'alert',
  },
]);

const statusItems = computed(() => {
  if (isEmpty.value) return [];
  return (dashboard.value?.byStatus ?? []).map((row) => ({
    label: statusLabel(row.status),
    value: row.count,
    tone: statusTone(row.status),
  }));
});

const TONES = ['primary', 'info', 'success', 'warning', 'danger'];

const categoryItems = computed(() => {
  if (isEmpty.value) return [];
  return (dashboard.value?.byCategory ?? []).map((row, index) => ({
    label: row.categoryName || 'Tanpa kategori',
    value: row.count,
    tone: TONES[index % TONES.length],
  }));
});

async function load() {
  loading.value = true;
  error.value = '';
  try {
    dashboard.value = await api('/dashboard');
  } catch (err) {
    error.value = err.message || 'Gagal memuat ringkasan laporan.';
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="page">
    <PageHeader
      title="Dashboard"
      subtitle="Ringkasan laporan kerusakan fasilitas fakultas."
    />

    <div v-if="loading" class="card loading-state" role="status">
      Memuat ringkasan laporan...
    </div>

    <div v-else-if="error" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat ringkasan">
        {{ error }}
      </BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="load">Coba lagi</BaseButton>
      </div>
    </div>

    <template v-else>
      <div class="stat-grid" aria-label="Ringkasan laporan">
        <StatCard
          v-for="card in cards"
          :key="card.label"
          :label="card.label"
          :value="card.value"
          :tone="card.tone"
          :icon="card.icon"
          to="/admin/laporan"
        />
      </div>

      <div v-if="isEmpty" class="card">
        <EmptyState
          title="Belum ada laporan"
          description="Ringkasan dan grafik akan tampil setelah laporan kerusakan pertama dibuat."
          icon="dashboard"
        />
      </div>

      <div v-else class="chart-grid">
        <BarChart
          title="Laporan per status"
          :items="statusItems"
          empty-text="Belum ada data status laporan."
        />
        <BarChart
          title="Laporan per kategori"
          :items="categoryItems"
          empty-text="Belum ada laporan pada kategori apa pun."
        />
      </div>
    </template>
  </div>
</template>
