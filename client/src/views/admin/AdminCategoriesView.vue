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

const categories = ref([]);
const loading = ref(true);
const error = ref('');
const successMessage = ref('');
const actionError = ref('');
const togglingId = ref(null);

const modal = ref(null);
const modalError = ref('');
const fieldErrors = ref({});
const submitting = ref(false);
const form = ref({ name: '', description: '' });

const formOpen = computed(
  () => modal.value?.type === 'create' || modal.value?.type === 'edit',
);
const formTitle = computed(() => (modal.value?.type === 'edit' ? 'Ubah kategori' : 'Tambah kategori'));

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api('/categories');
    categories.value = data?.data ?? [];
  } catch (err) {
    error.value = err.message || 'Gagal memuat daftar kategori.';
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
  form.value = { name: '', description: '' };
  modal.value = { type: 'create' };
}

function openEdit(category) {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  form.value = { name: category.name, description: category.description ?? '' };
  modal.value = { type: 'edit', category };
}

function askDeactivate(category) {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  modal.value = { type: 'deactivate', category };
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
  const description = form.value.description.trim();
  if (!name) errors.name = 'Nama wajib diisi.';
  else if (name.length < 2) errors.name = 'Nama minimal 2 karakter.';
  else if (name.length > 100) errors.name = 'Nama maksimal 100 karakter.';
  if (description.length > 255) errors.description = 'Deskripsi maksimal 255 karakter.';
  return { errors, name, description };
}

async function submitForm() {
  if (submitting.value) return;
  clearModalState();
  const { errors, name, description } = validateForm();
  if (Object.keys(errors).length) {
    fieldErrors.value = errors;
    modalError.value = 'Lengkapi data kategori yang ditandai.';
    return;
  }

  const editing = modal.value?.type === 'edit' ? modal.value.category : null;
  submitting.value = true;
  try {
    if (editing) {
      await api(`/categories/${editing.id}`, {
        method: 'PATCH',
        body: { name, description },
      });
      successMessage.value = `Kategori ${name} berhasil diperbarui.`;
    } else {
      await api('/categories', {
        method: 'POST',
        body: { name, description },
      });
      successMessage.value = `Kategori ${name} berhasil ditambahkan.`;
    }
    modal.value = null;
    await load();
  } catch (err) {
    modalError.value = err.message || 'Gagal menyimpan kategori.';
    const field = err.details?.field;
    if (field === 'name' || field === 'description') {
      fieldErrors.value = { ...fieldErrors.value, [field]: err.message };
    }
  } finally {
    submitting.value = false;
  }
}

async function confirmDeactivate() {
  if (submitting.value) return;
  const target = modal.value?.category;
  if (!target) return;
  modalError.value = '';
  submitting.value = true;
  try {
    await api(`/categories/${target.id}`, {
      method: 'PATCH',
      body: { isActive: false },
    });
    modal.value = null;
    successMessage.value = `Kategori ${target.name} berhasil dinonaktifkan.`;
    await load();
  } catch (err) {
    modalError.value = err.message || 'Gagal menonaktifkan kategori.';
  } finally {
    submitting.value = false;
  }
}

async function activate(category) {
  if (togglingId.value) return;
  successMessage.value = '';
  actionError.value = '';
  togglingId.value = category.id;
  try {
    await api(`/categories/${category.id}`, {
      method: 'PATCH',
      body: { isActive: true },
    });
    successMessage.value = `Kategori ${category.name} berhasil diaktifkan.`;
    await load();
  } catch (err) {
    actionError.value = err.message || 'Gagal mengaktifkan kategori.';
  } finally {
    togglingId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <div class="page">
    <PageHeader
      title="Kategori"
      subtitle="Kelola kategori kerusakan fasilitas yang tersedia untuk laporan."
    >
      <template #actions>
        <BaseButton variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          <span>Tambah kategori</span>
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
      Memuat daftar kategori...
    </div>

    <div v-else-if="error" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat kategori">
        {{ error }}
      </BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="load">Coba lagi</BaseButton>
      </div>
    </div>

    <div v-else-if="categories.length === 0" class="card">
      <EmptyState
        title="Belum ada kategori"
        description="Tambahkan kategori kerusakan agar dapat dipilih saat membuat laporan."
        icon="tag"
      />
    </div>

    <div v-else class="table-wrap admin-master-table admin-categories-table">
      <table>
        <thead>
          <tr>
            <th scope="col">Nama</th>
            <th scope="col">Deskripsi</th>
            <th scope="col">Status</th>
            <th scope="col">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="category in categories"
            :key="category.id"
            :class="{ 'row-inactive': !category.isActive }"
          >
            <td>
              <span class="table-title">{{ category.name }}</span>
            </td>
            <td>{{ category.description || '-' }}</td>
            <td>
              <BaseBadge
                :tone="category.isActive ? 'success' : 'neutral'"
                :data-active="String(category.isActive)"
              >
                {{ category.isActive ? 'Aktif' : 'Nonaktif' }}
              </BaseBadge>
            </td>
            <td>
              <div class="actions table-actions">
                <BaseButton
                  variant="secondary"
                  size="sm"
                  :disabled="togglingId === category.id"
                  @click="openEdit(category)"
                >
                  Ubah
                </BaseButton>
                <BaseButton
                  v-if="category.isActive"
                  variant="danger"
                  size="sm"
                  :disabled="togglingId === category.id"
                  @click="askDeactivate(category)"
                >
                  Nonaktifkan
                </BaseButton>
                <BaseButton
                  v-else
                  variant="secondary"
                  size="sm"
                  :loading="togglingId === category.id"
                  @click="activate(category)"
                >
                  Aktifkan
                </BaseButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal
      :open="formOpen"
      :title="formTitle"
      @update:open="handleModalOpen"
    >
      <BaseAlert
        v-if="modalError"
        tone="danger"
        :title="
          modal?.type === 'edit' ? 'Gagal memperbarui kategori' : 'Gagal menambahkan kategori'
        "
      >
        {{ modalError }}
      </BaseAlert>
      <p v-if="modal?.type === 'edit'" class="muted text-small modal-note">
        Status kategori diubah melalui tombol Nonaktifkan atau Aktifkan pada daftar
        kategori.
      </p>
      <BaseInput
        v-model="form.name"
        label="Nama"
        placeholder="Contoh: Listrik"
        maxlength="100"
        required
        :disabled="submitting"
        :error="fieldErrors.name"
      />
      <BaseTextarea
        v-model="form.description"
        label="Deskripsi"
        placeholder="Jelaskan jenis kerusakan yang termasuk kategori ini."
        :rows="3"
        maxlength="255"
        hint="Opsional, maksimal 255 karakter."
        :disabled="submitting"
        :error="fieldErrors.description"
      />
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
      title="Nonaktifkan kategori"
      @update:open="handleModalOpen"
    >
      <BaseAlert v-if="modalError" tone="danger" title="Gagal menonaktifkan kategori">
        {{ modalError }}
      </BaseAlert>
      <p class="modal-note">
        Kategori <strong>{{ modal?.category?.name }}</strong> tidak akan tampil pada
        pilihan kategori saat membuat laporan baru. Data kategori tetap tersimpan dan
        dapat diaktifkan kembali.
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
