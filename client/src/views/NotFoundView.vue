<script setup>
import { computed } from 'vue';
import { auth, homeFor } from '../stores/auth.js';

const target = computed(() =>
  auth.state.user ? homeFor(auth.state.user.role) : '/login',
);
</script>

<template>
  <div class="auth-shell">
    <div class="card not-found">
      <h1>Halaman tidak ditemukan</h1>
      <p>Halaman yang Anda cari tidak tersedia atau alamatnya tidak sesuai.</p>
      <RouterLink :to="target" class="btn btn-primary">
        {{ auth.state.user ? 'Kembali ke beranda' : 'Masuk ke aplikasi' }}
      </RouterLink>
    </div>
  </div>
</template>
