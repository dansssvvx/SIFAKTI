<script setup>
import { computed } from 'vue';
import { auth } from '../../stores/auth.js';
import PageHeader from '../../components/ui/PageHeader.vue';

const name = computed(() => auth.state.user?.name || 'Mahasiswa');
</script>

<template>
  <div class="page">
    <PageHeader
      :title="`Halo, ${name}`"
      subtitle="Pantau laporan kerusakan fasilitas kampus Anda."
    />
    <div class="card">
      <p class="muted">Beranda laporan mahasiswa sedang disiapkan.</p>
    </div>
  </div>
</template>
