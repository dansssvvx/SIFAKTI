<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { auth, homeFor } from '../stores/auth.js';
import { ROLE_LABELS } from '../lib/status.js';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseIcon from '../components/ui/BaseIcon.vue';

const route = useRoute();
const router = useRouter();
const sidebarOpen = ref(false);

const user = computed(() => auth.state.user);
const roleLabel = computed(() => ROLE_LABELS[user.value?.role] ?? '');

const navItems = computed(() => {
  switch (user.value?.role) {
    case 'STUDENT':
      return [{ to: '/mahasiswa', label: 'Beranda', icon: 'dashboard' }];
    case 'OFFICER':
      return [{ to: '/petugas', label: 'Tugas', icon: 'list' }];
    case 'ADMIN':
      return [
        { to: '/admin', label: 'Dashboard', icon: 'dashboard' },
        { to: '/admin/laporan', label: 'Laporan', icon: 'list' },
        { to: '/admin/pengguna', label: 'Pengguna', icon: 'users' },
        { to: '/admin/kategori', label: 'Kategori', icon: 'tag' },
        { to: '/admin/lokasi', label: 'Lokasi', icon: 'pin' },
      ];
    default:
      return [];
  }
});

watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false;
  },
);

async function handleLogout() {
  await auth.logout();
  sidebarOpen.value = false;
  router.replace(homeFor(null));
}
</script>

<template>
  <div class="app-shell" :class="{ 'sidebar-open': sidebarOpen }">
    <button
      v-if="sidebarOpen"
      type="button"
      class="sidebar-backdrop"
      aria-label="Tutup menu"
      @click="sidebarOpen = false"
    ></button>

    <aside id="app-sidebar" class="app-sidebar" aria-label="Navigasi utama">
      <div class="sidebar-brand">
        <span class="brand-mark" aria-hidden="true">SF</span>
        <span>SIFAKTI</span>
        <button
          type="button"
          class="sidebar-close"
          aria-label="Tutup menu"
          @click="sidebarOpen = false"
        >
          <BaseIcon name="close" :size="18" />
        </button>
      </div>

      <nav class="sidebar-nav" aria-label="Menu aplikasi">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
        >
          <BaseIcon :name="item.icon" :size="18" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <div class="sidebar-user">
          <strong>{{ user?.name }}</strong>
          <span>{{ roleLabel }}</span>
        </div>
        <BaseButton variant="sidebar" @click="handleLogout">
          <BaseIcon name="logout" :size="18" />
          <span>Keluar</span>
        </BaseButton>
      </div>
    </aside>

    <div class="app-main">
      <header class="app-topbar">
        <BaseButton
          variant="secondary"
          size="sm"
          aria-label="Buka menu"
          :aria-expanded="sidebarOpen ? 'true' : 'false'"
          aria-controls="app-sidebar"
          @click="sidebarOpen = true"
        >
          <BaseIcon name="menu" :size="18" />
        </BaseButton>
        <span class="app-topbar-title">SIFAKTI</span>
      </header>

      <main class="app-content">
        <RouterView />
      </main>
    </div>
  </div>
</template>
