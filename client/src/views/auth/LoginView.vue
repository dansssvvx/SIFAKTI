<script setup>
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { auth, homeFor } from '../../stores/auth.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';

const route = useRoute();
const router = useRouter();
const form = reactive({ email: '', password: '' });
const error = ref('');
const loading = ref(false);
const expired = computed(() => route.query.expired === '1');

async function submit() {
  error.value = '';
  if (!form.email.trim() || !form.password) {
    error.value = 'Email dan password wajib diisi';
    return;
  }
  loading.value = true;
  try {
    const user = await auth.login(form.email.trim(), form.password);
    const redirect =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : null;
    await router.push(redirect || homeFor(user.role));
  } catch (err) {
    error.value = err.message || 'Gagal masuk. Silakan coba lagi.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-form">
    <div class="auth-heading">
      <h2>Masuk</h2>
      <p>Masuk untuk melaporkan dan memantau kerusakan fasilitas.</p>
    </div>

    <BaseAlert v-if="error" tone="danger">{{ error }}</BaseAlert>
    <BaseAlert v-else-if="expired" tone="info">
      Sesi berakhir, silakan masuk kembali.
    </BaseAlert>

    <form class="auth-form" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="form.email"
        label="Email"
        type="email"
        autocomplete="email"
        placeholder="nama@contoh.ac.id"
        required
        :disabled="loading"
      />
      <BaseInput
        v-model="form.password"
        label="Password"
        type="password"
        autocomplete="current-password"
        required
        :disabled="loading"
      />
      <BaseButton type="submit" variant="primary" :loading="loading" block>
        Masuk
      </BaseButton>
    </form>

    <p class="auth-switch">
      Belum punya akun?
      <RouterLink to="/register">Daftar</RouterLink>
    </p>
  </div>
</template>
