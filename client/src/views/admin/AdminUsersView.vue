<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { ROLE_LABELS } from '../../lib/status.js';
import { auth } from '../../stores/auth.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseBadge from '../../components/ui/BaseBadge.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseIcon from '../../components/ui/BaseIcon.vue';
import BaseInput from '../../components/ui/BaseInput.vue';
import BaseModal from '../../components/ui/BaseModal.vue';
import BaseSelect from '../../components/ui/BaseSelect.vue';
import EmptyState from '../../components/ui/EmptyState.vue';
import PageHeader from '../../components/ui/PageHeader.vue';
import PaginationBar from '../../components/ui/PaginationBar.vue';

const LIMIT = 10;
const ROLE_OPTIONS = [
  { value: 'STUDENT', label: ROLE_LABELS.STUDENT },
  { value: 'OFFICER', label: ROLE_LABELS.OFFICER },
  { value: 'ADMIN', label: ROLE_LABELS.ADMIN },
];
const ACTIVE_OPTIONS = [
  { value: 'true', label: 'Aktif' },
  { value: 'false', label: 'Nonaktif' },
];

const currentUser = computed(() => auth.state.user);

const users = ref([]);
const meta = ref({ page: 1, limit: LIMIT, total: 0, totalPages: 0 });
const page = ref(1);
const emptyFilters = () => ({ q: '', role: '', isActive: '' });
const draft = ref(emptyFilters());
const applied = ref(emptyFilters());
const loading = ref(true);
const error = ref('');
const successMessage = ref('');
const actionError = ref('');
const togglingId = ref(null);

const modal = ref(null);
const modalError = ref('');
const fieldErrors = ref({});
const submitting = ref(false);

const createForm = ref({ name: '', email: '', password: '', role: 'STUDENT' });
const editForm = ref({ name: '' });
const resetForm = ref({ newPassword: '', confirmPassword: '' });

const hasActiveFilters = computed(() => {
  const filters = applied.value;
  return Boolean(filters.q.trim() || filters.role || filters.isActive);
});

const modalTitle = computed(() => {
  if (modal.value?.type === 'create') return 'Tambah pengguna';
  if (modal.value?.type === 'edit') return 'Ubah pengguna';
  if (modal.value?.type === 'reset') return 'Reset password';
  return '';
});

const modalOpen = computed(() => Boolean(modal.value));

function buildQuery() {
  const params = new URLSearchParams({
    page: String(page.value),
    limit: String(LIMIT),
  });
  const filters = applied.value;
  const q = filters.q.trim();
  if (filters.role) params.set('role', filters.role);
  if (filters.isActive) params.set('isActive', filters.isActive);
  if (q) params.set('q', q);
  return params.toString();
}

async function loadUsers() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api(`/users?${buildQuery()}`);
    users.value = data?.data ?? [];
    meta.value = data?.meta ?? {
      page: page.value,
      limit: LIMIT,
      total: 0,
      totalPages: 0,
    };
    if (page.value > 1 && users.value.length === 0 && meta.value.totalPages < page.value) {
      page.value = Math.max(1, meta.value.totalPages);
      return loadUsers();
    }
  } catch (err) {
    error.value = err.message || 'Gagal memuat daftar pengguna.';
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  applied.value = { ...draft.value, q: draft.value.q.trim() };
  page.value = 1;
  loadUsers();
}

function resetFilters() {
  draft.value = emptyFilters();
  applied.value = emptyFilters();
  page.value = 1;
  loadUsers();
}

function changePage(next) {
  page.value = next;
  loadUsers();
}

function clearModalState() {
  modalError.value = '';
  fieldErrors.value = {};
}

function openCreate() {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  createForm.value = { name: '', email: '', password: '', role: 'STUDENT' };
  modal.value = { type: 'create' };
}

function openEdit(user) {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  editForm.value = { name: user.name };
  modal.value = { type: 'edit', user };
}

function openReset(user) {
  successMessage.value = '';
  actionError.value = '';
  clearModalState();
  resetForm.value = { newPassword: '', confirmPassword: '' };
  modal.value = { type: 'reset', user };
}

function closeModal() {
  if (submitting.value) return;
  modal.value = null;
  clearModalState();
}

function handleModalOpen(open) {
  if (!open) closeModal();
}

function validateName(value) {
  const name = value.trim();
  if (!name) return 'Nama wajib diisi.';
  if (name.length > 100) return 'Nama maksimal 100 karakter.';
  return '';
}

function validatePassword(value, fieldLabel) {
  if (!value) return `${fieldLabel} wajib diisi.`;
  const bytes = new TextEncoder().encode(value).length;
  if (bytes < 8) return 'Password minimal 8 karakter.';
  if (bytes > 72) return 'Password maksimal 72 byte.';
  return '';
}

async function submitCreate() {
  if (submitting.value) return;
  clearModalState();
  const name = createForm.value.name.trim();
  const email = createForm.value.email.trim();
  const password = createForm.value.password;
  const role = createForm.value.role;
  const errors = {};
  const nameError = validateName(name);
  if (nameError) errors.name = nameError;
  if (!email) errors.email = 'Email wajib diisi.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Format email tidak valid.';
  const passwordError = validatePassword(password, 'Password');
  if (passwordError) errors.password = passwordError;
  if (!role) errors.role = 'Role wajib dipilih.';
  if (Object.keys(errors).length) {
    fieldErrors.value = errors;
    modalError.value = 'Lengkapi data pengguna yang ditandai.';
    return;
  }

  submitting.value = true;
  try {
    await api('/users', {
      method: 'POST',
      body: { name, email, password, role },
    });
    modal.value = null;
    successMessage.value = `Pengguna ${name} berhasil ditambahkan.`;
    draft.value = emptyFilters();
    applied.value = emptyFilters();
    page.value = 1;
    await loadUsers();
  } catch (err) {
    modalError.value = err.message || 'Gagal menambahkan pengguna.';
    const field = err.details?.field;
    if (field && ['name', 'email', 'password', 'role'].includes(field)) {
      fieldErrors.value = { ...fieldErrors.value, [field]: err.message };
    }
  } finally {
    submitting.value = false;
  }
}

async function submitEdit() {
  if (submitting.value) return;
  clearModalState();
  const target = modal.value?.user;
  if (!target) return;
  const name = editForm.value.name.trim();
  const nameError = validateName(name);
  if (nameError) {
    fieldErrors.value = { name: nameError };
    modalError.value = 'Periksa kembali nama pengguna.';
    return;
  }

  submitting.value = true;
  try {
    await api(`/users/${target.id}`, { method: 'PATCH', body: { name } });
    modal.value = null;
    successMessage.value = `Nama pengguna berhasil diperbarui menjadi ${name}.`;
    await loadUsers();
  } catch (err) {
    modalError.value = err.message || 'Gagal memperbarui pengguna.';
    if (err.details?.field === 'name') {
      fieldErrors.value = { ...fieldErrors.value, name: err.message };
    }
  } finally {
    submitting.value = false;
  }
}

async function submitReset() {
  if (submitting.value) return;
  clearModalState();
  const target = modal.value?.user;
  if (!target) return;
  const { newPassword, confirmPassword } = resetForm.value;
  const errors = {};
  const passwordError = validatePassword(newPassword, 'Password baru');
  if (passwordError) errors.newPassword = passwordError;
  if (!confirmPassword) errors.confirmPassword = 'Konfirmasi password wajib diisi.';
  else if (confirmPassword !== newPassword) {
    errors.confirmPassword = 'Konfirmasi password tidak cocok.';
  }
  if (Object.keys(errors).length) {
    fieldErrors.value = errors;
    modalError.value = 'Lengkapi data password yang ditandai.';
    return;
  }

  submitting.value = true;
  try {
    await api(`/users/${target.id}/reset-password`, {
      method: 'POST',
      body: { newPassword },
    });
    modal.value = null;
    successMessage.value = `Password ${target.name} berhasil direset.`;
  } catch (err) {
    modalError.value = err.message || 'Gagal mereset password.';
    const field = err.details?.field;
    if (field === 'newPassword' || field === 'password') {
      fieldErrors.value = { ...fieldErrors.value, newPassword: err.message };
    }
  } finally {
    submitting.value = false;
  }
}

async function toggleActive(user) {
  if (togglingId.value) return;
  successMessage.value = '';
  actionError.value = '';
  togglingId.value = user.id;
  const nextActive = !user.isActive;
  try {
    await api(`/users/${user.id}`, {
      method: 'PATCH',
      body: { isActive: nextActive },
    });
    successMessage.value = nextActive
      ? `Akun ${user.name} berhasil diaktifkan.`
      : `Akun ${user.name} berhasil dinonaktifkan.`;
    await loadUsers();
  } catch (err) {
    actionError.value = err.message || 'Gagal mengubah status pengguna.';
  } finally {
    togglingId.value = null;
  }
}

onMounted(loadUsers);
</script>

<template>
  <div class="page">
    <PageHeader
      title="Pengguna"
      subtitle="Kelola akun mahasiswa, petugas, dan admin SIFAKTI."
    >
      <template #actions>
        <BaseButton variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          <span>Tambah pengguna</span>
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

    <form class="card filter-form filter-form-3" novalidate @submit.prevent="applyFilters">
      <BaseInput
        v-model="draft.q"
        label="Cari pengguna"
        placeholder="Cari nama atau email"
        type="search"
        :disabled="loading"
      />
      <BaseSelect
        v-model="draft.role"
        label="Role"
        placeholder="Semua role"
        :options="ROLE_OPTIONS"
        :disabled="loading"
      />
      <BaseSelect
        v-model="draft.isActive"
        label="Status"
        placeholder="Semua status"
        :options="ACTIVE_OPTIONS"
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
      Memuat daftar pengguna...
    </div>

    <div v-else-if="error" class="stack">
      <BaseAlert tone="danger" title="Gagal memuat pengguna">
        {{ error }}
      </BaseAlert>
      <div>
        <BaseButton variant="secondary" @click="loadUsers">Coba lagi</BaseButton>
      </div>
    </div>

    <template v-else>
      <div v-if="users.length === 0" class="card">
        <EmptyState
          title="Belum ada pengguna"
          :description="
            hasActiveFilters
              ? 'Tidak ada pengguna yang sesuai dengan filter yang dipilih.'
              : 'Belum ada akun pengguna yang terdaftar.'
          "
          icon="users"
        />
      </div>

      <template v-else>
        <div class="table-wrap admin-users-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Nama</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">Dibuat</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="user in users"
                :key="user.id"
                :class="{ 'row-inactive': !user.isActive }"
              >
                <td>
                  <span class="table-title">{{ user.name }}</span>
                </td>
                <td>{{ user.email }}</td>
                <td>{{ ROLE_LABELS[user.role] ?? user.role }}</td>
                <td>
                  <BaseBadge
                    :tone="user.isActive ? 'success' : 'neutral'"
                    :data-active="String(user.isActive)"
                  >
                    {{ user.isActive ? 'Aktif' : 'Nonaktif' }}
                  </BaseBadge>
                </td>
                <td class="nowrap">{{ formatDateTime(user.createdAt) }}</td>
                <td>
                  <div class="actions table-actions">
                    <BaseButton
                      variant="secondary"
                      size="sm"
                      :disabled="togglingId === user.id"
                      @click="openEdit(user)"
                    >
                      Ubah
                    </BaseButton>
                    <BaseButton
                      variant="secondary"
                      size="sm"
                      :disabled="togglingId === user.id"
                      @click="openReset(user)"
                    >
                      Reset password
                    </BaseButton>
                    <BaseButton
                      v-if="user.isActive"
                      variant="danger"
                      size="sm"
                      :disabled="user.id === currentUser?.id || togglingId === user.id"
                      :title="
                        user.id === currentUser?.id
                          ? 'Akun yang sedang digunakan tidak dapat dinonaktifkan.'
                          : undefined
                      "
                      @click="toggleActive(user)"
                    >
                      Nonaktifkan
                    </BaseButton>
                    <BaseButton
                      v-else
                      variant="secondary"
                      size="sm"
                      :loading="togglingId === user.id"
                      @click="toggleActive(user)"
                    >
                      Aktifkan
                    </BaseButton>
                  </div>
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

    <BaseModal :open="modalOpen" :title="modalTitle" @update:open="handleModalOpen">
      <template v-if="modal?.type === 'create'">
        <BaseAlert v-if="modalError" tone="danger" title="Gagal menambahkan pengguna">
          {{ modalError }}
        </BaseAlert>
        <BaseInput
          v-model="createForm.name"
          label="Nama"
          placeholder="Nama lengkap pengguna"
          maxlength="100"
          required
          :disabled="submitting"
          :error="fieldErrors.name"
        />
        <BaseInput
          v-model="createForm.email"
          label="Email"
          type="email"
          placeholder="nama@sifakti.test"
          maxlength="255"
          required
          :disabled="submitting"
          :error="fieldErrors.email"
        />
        <BaseInput
          v-model="createForm.password"
          label="Password"
          type="password"
          placeholder="Minimal 8 karakter"
          maxlength="72"
          hint="Minimal 8 karakter, maksimal 72 byte."
          required
          :disabled="submitting"
          :error="fieldErrors.password"
        />
        <BaseSelect
          v-model="createForm.role"
          label="Role"
          :options="ROLE_OPTIONS"
          required
          :disabled="submitting"
          :error="fieldErrors.role"
        />
      </template>

      <template v-else-if="modal?.type === 'edit'">
        <BaseAlert v-if="modalError" tone="danger" title="Gagal memperbarui pengguna">
          {{ modalError }}
        </BaseAlert>
        <dl class="detail-list modal-readonly">
          <div class="detail-row">
            <dt>Email</dt>
            <dd>{{ modal.user.email }}</dd>
          </div>
          <div class="detail-row">
            <dt>Role</dt>
            <dd>{{ ROLE_LABELS[modal.user.role] ?? modal.user.role }}</dd>
          </div>
        </dl>
        <p class="muted text-small modal-note">
          Email dan role tidak dapat diubah melalui formulir ini.
        </p>
        <BaseInput
          v-model="editForm.name"
          label="Nama"
          maxlength="100"
          required
          :disabled="submitting"
          :error="fieldErrors.name"
        />
      </template>

      <template v-else-if="modal?.type === 'reset'">
        <BaseAlert v-if="modalError" tone="danger" title="Gagal mereset password">
          {{ modalError }}
        </BaseAlert>
        <p class="muted text-small modal-note">
          Password baru untuk <strong>{{ modal.user.name }}</strong>. Sesi aktif pengguna
          akan diakhiri setelah password direset.
        </p>
        <BaseInput
          v-model="resetForm.newPassword"
          label="Password baru"
          type="password"
          placeholder="Minimal 8 karakter"
          maxlength="72"
          hint="Minimal 8 karakter, maksimal 72 byte."
          required
          :disabled="submitting"
          :error="fieldErrors.newPassword"
        />
        <BaseInput
          v-model="resetForm.confirmPassword"
          label="Konfirmasi password baru"
          type="password"
          placeholder="Ulangi password baru"
          maxlength="72"
          required
          :disabled="submitting"
          :error="fieldErrors.confirmPassword"
        />
      </template>

      <template #footer>
        <template v-if="modal?.type === 'create'">
          <BaseButton variant="secondary" :disabled="submitting" @click="closeModal">
            Batal
          </BaseButton>
          <BaseButton variant="primary" :loading="submitting" @click="submitCreate">
            Tambah pengguna
          </BaseButton>
        </template>
        <template v-else-if="modal?.type === 'edit'">
          <BaseButton variant="secondary" :disabled="submitting" @click="closeModal">
            Batal
          </BaseButton>
          <BaseButton variant="primary" :loading="submitting" @click="submitEdit">
            Simpan perubahan
          </BaseButton>
        </template>
        <template v-else-if="modal?.type === 'reset'">
          <BaseButton variant="secondary" :disabled="submitting" @click="closeModal">
            Batal
          </BaseButton>
          <BaseButton variant="primary" :loading="submitting" @click="submitReset">
            Reset password
          </BaseButton>
        </template>
      </template>
    </BaseModal>
  </div>
</template>
