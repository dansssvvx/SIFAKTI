<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../../lib/api.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import PhotoUploader from '../../components/reports/PhotoUploader.vue';
import ReportFields from '../../components/reports/ReportFields.vue';

const router = useRouter();

const form = ref({ title: '', description: '', categoryId: '', locationId: '' });
const photos = ref([]);
const categories = ref([]);
const locations = ref([]);
const errors = ref({});
const formError = ref('');
const loading = ref(true);
const loadError = ref('');
const submitting = ref(false);

async function loadMaster() {
  loading.value = true;
  loadError.value = '';
  try {
    const [categoryData, locationData] = await Promise.all([
      api('/categories'),
      api('/locations'),
    ]);
    categories.value = (categoryData?.data ?? []).filter((item) => item.isActive);
    locations.value = (locationData?.data ?? []).filter((item) => item.isActive);
  } catch (err) {
    loadError.value = err.message || 'Gagal memuat kategori dan lokasi.';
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

  if (photos.value.length < 1) next.photos = 'Foto bukti minimal 1 foto.';
  else if (photos.value.length > 3) next.photos = 'Foto bukti maksimal 3 foto.';

  errors.value = next;
  return Object.keys(next).length === 0;
}

async function submit() {
  if (submitting.value) return;
  formError.value = '';

  if (!validate()) {
    formError.value = 'Lengkapi data laporan yang ditandai.';
    return;
  }

  submitting.value = true;
  try {
    const payload = new FormData();
    payload.append('title', form.value.title.trim());
    payload.append('description', form.value.description.trim());
    payload.append('categoryId', String(form.value.categoryId));
    payload.append('locationId', String(form.value.locationId));
    for (const photo of photos.value) {
      payload.append('photos', photo);
    }

    const data = await api('/reports', { method: 'POST', form: payload });
    await router.push(`/laporan/${data.report.id}`);
  } catch (err) {
    formError.value = err.message || 'Gagal mengirim laporan.';
    if (err.details?.field) {
      errors.value = { ...errors.value, [err.details.field]: err.message };
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(loadMaster);
</script>

<template>
  <div class="page">
    <div class="inline">
      <RouterLink to="/mahasiswa" class="back-link">
        <BaseIcon name="arrow-left" :size="16" />
        <span>Kembali ke beranda</span>
      </RouterLink>
    </div>

    <PageHeader
      title="Buat laporan"
      subtitle="Laporkan kerusakan fasilitas kampus dengan detail dan foto bukti."
    />

    <div v-if="loading" class="card loading-state" role="status">
      Memuat data formulir...
    </div>

    <div v-else-if="loadError" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat data">{{ loadError }}</BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="loadMaster">Coba lagi</BaseButton>
      </div>
    </div>

    <form v-else class="card stack" novalidate @submit.prevent="submit">
      <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>

      <ReportFields
        v-model="form"
        :categories="categories"
        :locations="locations"
        :errors="errors"
        :disabled="submitting"
      />

      <div>
        <PhotoUploader
          v-model="photos"
          :min="1"
          :max="3"
          label="Foto bukti"
          hint="Lampirkan 1–3 foto kerusakan. Format JPEG, PNG, atau WebP, maksimal 5 MB per foto."
        />
        <p v-if="errors.photos" class="field-error">{{ errors.photos }}</p>
      </div>

      <div class="form-actions">
        <RouterLink to="/mahasiswa" class="btn btn-secondary">Batal</RouterLink>
        <BaseButton type="submit" variant="primary" :loading="submitting">
          Kirim laporan
        </BaseButton>
      </div>
    </form>
  </div>
</template>
