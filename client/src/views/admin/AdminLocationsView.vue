<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../../lib/api.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseModal from '../../components/ui/BaseModal.vue';
import BaseTextarea from '../../components/ui/BaseTextarea.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import PageHeader from '../../components/ui/PageHeader.vue';

const locations = ref([]);
const loading = ref(true);
const error = ref('');
const successMessage = ref('');
const actionError = ref('');
const togglingId = ref(null);

const modal = ref(null);
const modalError = ref('');
const fieldErrors = ref({});
const submitting = ref(false);
const form = ref({ name: '', building: '', floor: '', description: '' });

const formOpen = computed(
  () => modal.value?.type === 'create' || modal.value?.type === 'edit',
);
const formTitle = computed(() =>
  modal.value?.type === 'edit' ? 'Ubah lokasi' : 'Tambah lokasi',
);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api('/locations');
    locations.value = data?.data ?? [];
  } catch (err) {
    error.value = err.message || 'Gagal memuat daftar lokasi.';
  } finally {
    loading.value = false;
  }
}

function clearModalState() {
  modalError.value = '';
  fieldErrors.value = {};
}

function openCreate() {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  form.value = { name: '', building: '', floor: '', description: '' };
  modal.value = { type: 'create' };
}

function openEdit(location) {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  form.value = {
    name: location.name,
    building: location.building,
    floor: location.floor ?? '',
    description: location.description ?? '',
  };
  modal.value = { type: 'edit', location };
}

function askDeactivate(location) {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  modal.value = { type: 'deactivate', location };
}

function closeModal() {
  if (submitting.value) return;
  modal.value = null;
  clearModalState();
}

function handleModalOpen(open) {
  if (!open) closeModal();
}

function validateForm() {
  const errors = {};
  const name = form.value.name.trim();
  const building = form.value.building.trim();
  const floor = form.value.floor.trim();
  const description = form.value.description.trim();
  if (!name) errors.name = 'Nama wajib diisi.';
  else if (name.length < 2) errors.name = 'Nama minimal 2 karakter.';
  else if (name.length > 100) errors.name = 'Nama maksimal 100 karakter.';
  if (!building) errors.building = 'Gedung wajib diisi.';
  else if (building.length < 2) errors.building = 'Gedung minimal 2 karakter.';
  else if (building.length > 100) errors.building = 'Gedung maksimal 100 karakter.';
  if (floor.length > 20) errors.floor = 'Lantai maksimal 20 karakter.';
  if (description.length > 255) errors.description = 'Deskripsi maksimal 255 karakter.';
  return { errors, name, building, floor, description };
}

async function submitForm() {
  if (submitting.value) return;
  clearModalState();
  const { errors, name, building, floor, description } = validateForm();
  if (Object.keys(errors).length) {
    fieldErrors.value = errors;
    modalError.value = 'Lengkapi data lokasi yang ditandai.';
    return;
  }

  const editing = modal.value?.type === 'edit' ? modal.value.location : null;
  submitting.value = true;
  try {
    if (editing) {
      await api(`/locations/${editing.id}`, {
        method: 'PATCH',
        body: { name, building, floor, description },
      });
      successMessage.value = `Lokasi ${name} berhasil diperbarui.`;
    } else {
      await api('/locations', {
        method: 'POST',
        body: { name, building, floor, description },
      });
      successMessage.value = `Lokasi ${name} berhasil ditambahkan.`;
    }
    modal.value = null;
    await load();
  } catch (err) {
    modalError.value = err.message || 'Gagal menyimpan lokasi.';
    const field = err.details?.field;
    if (field === 'name' || field === 'building' || field === 'floor' || field === 'description') {
      fieldErrors.value = { ...fieldErrors.value, [field]: err.message };
    }
  } finally {
    submitting.value = false;
  }
}

async function confirmDeactivate() {
  if (submitting.value) return;
  const target = modal.value?.location;
  if (!target) return;
  modalError.value = '';
  submitting.value = true;
  try {
    await api(`/locations/${target.id}`, {
      method: 'PATCH',
      body: { isActive: false },
    });
    modal.value = null;
    successMessage.value = `Lokasi ${target.name} berhasil dinonaktifkan.`;
    await load();
  } catch (err) {
    modalError.value = err.message || 'Gagal menonaktifkan lokasi.';
  } finally {
    submitting.value = false;
  }
}

async function activate(location) {
  if (togglingId.value) return;
  successMessage.value = '';
  actionError.value = '';
  togglingId.value = location.id;
  try {
    await api(`/locations/${location.id}`, {
      method: 'PATCH',
      body: { isActive: true },
    });
    successMessage.value = `Lokasi ${location.name} berhasil diaktifkan.`;
    await load();
  } catch (err) {
    actionError.value = err.message || 'Gagal mengaktifkan lokasi.';
  } finally {
    togglingId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <div class="page">
    <PageHeader
      title="Lokasi"
      subtitle="Kelola lokasi fasilitas kampus yang dapat dipilih pada laporan."
    >
      <template #actions>
        <BaseButton variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          <span>Tambah lokasi</span>
        </BaseButton>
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

    <BaseAlert
      v-if="actionError"
      tone="danger"
      title="Gagal mengubah status"
      dismissible
      @dismiss="actionError = ''"
    >
      {{ actionError }}
    </BaseAlert>

    <div v-if="loading" class="card loading-state" role="status">
      Memuat daftar lokasi...
    </div>

    <div v-else-if="error" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat lokasi">
        {{ error }}
      </BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="load">Coba lagi</BaseButton>
      </div>
    </div>

    <div v-else-if="locations.length === 0" class="card">
      <EmptyState
        title="Belum ada lokasi"
        description="Tambahkan lokasi fasilitas agar dapat dipilih saat membuat laporan."
        icon="pin"
      />
    </div>

    <div v-else class="table-wrap admin-master-table admin-locations-table">
      <table>
        <thead>
          <tr>
            <th scope="col">Nama</th>
            <th scope="col">Gedung</th>
            <th scope="col">Lantai</th>
            <th scope="col">Deskripsi</th>
            <th scope="col">Status</th>
            <th scope="col">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="location in locations"
            :key="location.id"
            :class="{ 'row-inactive': !location.isActive }"
          >
            <td>
              <span class="table-title">{{ location.name }}</span>
            </td>
            <td>{{ location.building }}</td>
            <td>{{ location.floor || '-' }}</td>
            <td>{{ location.description || '-' }}</td>
            <td>
              <BaseBadge
                :tone="location.isActive ? 'success' : 'neutral'"
                :data-active="String(location.isActive)"
              >
                {{ location.isActive ? 'Aktif' : 'Nonaktif' }}
              </BaseBadge>
            </td>
            <td>
              <div class="actions table-actions">
                <BaseButton
                  variant="secondary"
                  size="sm"
                  :disabled="togglingId === location.id"
                  @click="openEdit(location)"
                >
                  Ubah
                </BaseButton>
                <BaseButton
                  v-if="location.isActive"
                  variant="danger"
                  size="sm"
                  :disabled="togglingId === location.id"
                  @click="askDeactivate(location)"
                >
                  Nonaktifkan
                </BaseButton>
                <BaseButton
                  v-else
                  variant="secondary"
                  size="sm"
                  :loading="togglingId === location.id"
                  @click="activate(location)"
                >
                  Aktifkan
                </BaseButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal :open="formOpen" :title="formTitle" @update:open="handleModalOpen">
      <BaseAlert
        v-if="modalError"
        tone="danger"
        :title="
          modal?.type === 'edit' ? 'Gagal memperbarui lokasi' : 'Gagal menambahkan lokasi'
        "
      >
        {{ modalError }}
      </BaseAlert>
      <p v-if="modal?.type === 'edit'" class="muted text-small modal-note">
        Status lokasi diubah melalui tombol Nonaktifkan atau Aktifkan pada daftar lokasi.
      </p>
      <div class="form-grid">
        <BaseInput
          v-model="form.name"
          label="Nama"
          placeholder="Contoh: Ruang A101"
          maxlength="100"
          required
          :disabled="submitting"
          :error="fieldErrors.name"
        />
        <BaseInput
          v-model="form.building"
          label="Gedung"
          placeholder="Contoh: Gedung A"
          maxlength="100"
          required
          :disabled="submitting"
          :error="fieldErrors.building"
        />
        <BaseInput
          v-model="form.floor"
          label="Lantai"
          placeholder="Contoh: 1"
          maxlength="20"
          hint="Opsional, maksimal 20 karakter."
          :disabled="submitting"
          :error="fieldErrors.floor"
        />
        <div class="field-full">
          <BaseTextarea
            v-model="form.description"
            label="Deskripsi"
            placeholder="Tambahkan keterangan lokasi bila diperlukan."
            :rows="3"
            maxlength="255"
            hint="Opsional, maksimal 255 karakter."
            :disabled="submitting"
            :error="fieldErrors.description"
          />
        </div>
      </div>
      <template #footer>
        <BaseButton variant="secondary" :disabled="submitting" @click="closeModal">
          Batal
        </BaseButton>
        <BaseButton variant="primary" :loading="submitting" @click="submitForm">
          Simpan
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :open="modal?.type === 'deactivate'"
      title="Nonaktifkan lokasi"
      @update:open="handleModalOpen"
    >
      <BaseAlert v-if="modalError" tone="danger" title="Gagal menonaktifkan lokasi">
        {{ modalError }}
      </BaseAlert>
      <p class="modal-note">
        Lokasi <strong>{{ modal?.location?.name }}</strong> —
        {{ modal?.location?.building }} tidak akan tampil pada pilihan lokasi saat
        membuat laporan baru. Data lokasi tetap tersimpan dan dapat diaktifkan kembali.
      </p>
      <template #footer>
        <BaseButton variant="secondary" :disabled="submitting" @click="closeModal">
          Batal
        </BaseButton>
        <BaseButton variant="danger" :loading="submitting" @click="confirmDeactivate">
          Nonaktifkan
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
