<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../../lib/api.js';
import { statusLabel } from '../../lib/status.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import ReportFields from '../../components/reports/ReportFields.vue';

const route = useRoute();
const router = useRouter();

const report = ref(null);
const categories = ref([]);
const locations = ref([]);
const form = ref({ title: '', description: '', categoryId: '', locationId: '' });
const errors = ref({});
const formError = ref('');
const conflictError = ref('');
const loading = ref(true);
const loadError = ref('');
const notFound = ref(false);
const submitting = ref(false);

const reportId = computed(() => report.value?.id ?? route.params.id);
const detailPath = computed(() => `/laporan/${reportId.value}`);
const isEditable = computed(() => report.value?.status === 'PENDING');

async function load() {
  loading.value = true;
  loadError.value = '';
  notFound.value = false;
  try {
    const [reportData, categoryData, locationData] = await Promise.all([
      api(`/reports/${route.params.id}`),
      api('/categories'),
      api('/locations'),
    ]);
    report.value = reportData.report;
    categories.value = (categoryData?.data ?? []).filter((item) => item.isActive);
    locations.value = (locationData?.data ?? []).filter((item) => item.isActive);
    form.value = {
      title: report.value.title,
      description: report.value.description,
      categoryId: String(report.value.categoryId),
      locationId: String(report.value.locationId),
    };
  } catch (err) {
    if (err.status === 404) {
      notFound.value = true;
      report.value = null;
    } else {
      loadError.value = err.message || 'Gagal memuat laporan.';
    }
  } finally {
    loading.value = false;
  }
}

function validate() {
  const next = {};
  const title = form.value.title.trim();
  const description = form.value.description.trim();

  if (!title) next.title = 'Judul laporan wajib diisi.';
  else if (title.length < 5) next.title = 'Judul laporan minimal 5 karakter.';
  else if (title.length > 120) next.title = 'Judul laporan maksimal 120 karakter.';

  if (!description) next.description = 'Deskripsi wajib diisi.';
  else if (description.length < 10) next.description = 'Deskripsi minimal 10 karakter.';
  else if (description.length > 2000) next.description = 'Deskripsi maksimal 2000 karakter.';

  if (!form.value.categoryId) next.categoryId = 'Kategori wajib dipilih.';
  if (!form.value.locationId) next.locationId = 'Lokasi wajib dipilih.';

  errors.value = next;
  return Object.keys(next).length === 0;
}

async function submit() {
  if (submitting.value) return;
  formError.value = '';
  conflictError.value = '';

  if (!validate()) {
    formError.value = 'Lengkapi data laporan yang ditandai.';
    return;
  }

  submitting.value = true;
  try {
    await api(`/reports/${report.value.id}`, {
      method: 'PATCH',
      body: {
        title: form.value.title.trim(),
        description: form.value.description.trim(),
        categoryId: Number(form.value.categoryId),
        locationId: Number(form.value.locationId),
      },
    });
    await router.push(detailPath.value);
  } catch (err) {
    if (err.status === 409) {
      conflictError.value =
        err.message || 'Laporan tidak dapat diubah karena statusnya sudah berubah.';
    } else {
      formError.value = err.message || 'Gagal menyimpan perubahan.';
      if (err.details?.field) {
        errors.value = { ...errors.value, [err.details.field]: err.message };
      }
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="page">
    <div class="inline">
      <RouterLink :to="detailPath" class="back-link">
        <BaseIcon name="arrow-left" :size="16" />
        <span>Kembali ke detail laporan</span>
      </RouterLink>
    </div>

    <PageHeader
      title="Ubah laporan"
      subtitle="Perbarui informasi laporan selama status masih menunggu verifikasi."
    />

    <div v-if="loading" class="card loading-state" role="status">
      Memuat laporan...
    </div>

    <div v-else-if="notFound" class="card empty-state">
      <h1 class="page-title">Laporan tidak ditemukan</h1>
      <p class="muted">
        Laporan yang Anda cari tidak tersedia atau tidak termasuk laporan milik Anda.
      </p>
      <RouterLink to="/mahasiswa" class="btn btn-secondary">Kembali ke beranda</RouterLink>
    </div>

    <div v-else-if="loadError" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat data">{{ loadError }}</BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="load">Coba lagi</BaseButton>
      </div>
    </div>

    <div v-else-if="report && !isEditable" class="card stack">
      <BaseAlert tone="warning" title="Laporan tidak dapat diubah">
        Laporan berstatus {{ statusLabel(report.status) }} sudah diproses sehingga isinya
        tidak dapat diubah lagi.
      </BaseAlert>
      <div>
        <RouterLink :to="detailPath" class="btn btn-secondary">
          Kembali ke detail laporan
        </RouterLink>
      </div>
    </div>

    <form v-else-if="report" class="card stack" novalidate @submit.prevent="submit">
      <BaseAlert v-if="conflictError" tone="danger" title="Perubahan gagal disimpan">
        <span>{{ conflictError }}</span>
        <div class="alert-action">
          <RouterLink :to="detailPath" class="btn btn-secondary btn-sm">
            Lihat detail laporan
          </RouterLink>
        </div>
      </BaseAlert>
      <BaseAlert v-else-if="formError" tone="danger">{{ formError }}</BaseAlert>

      <ReportFields
        v-model="form"
        :categories="categories"
        :locations="locations"
        :errors="errors"
        :disabled="submitting"
      />

      <p class="muted text-small form-note">
        <BaseIcon name="image" :size="16" />
        <span>Foto bukti tidak dapat diubah.</span>
      </p>

      <div class="form-actions">
        <RouterLink :to="detailPath" class="btn btn-secondary">Batal</RouterLink>
        <BaseButton type="submit" variant="primary" :loading="submitting">
          Simpan perubahan
        </BaseButton>
      </div>
    </form>
  </div>
</template>
