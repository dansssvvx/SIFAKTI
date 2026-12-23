<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { auth, homeFor } from '../../stores/auth.js';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import BaseButton from '../../components/ui/BaseButton.vue';
import BaseInput from '../../components/ui/BaseInput.vue';

const router = useRouter();
const form = reactive({ name: '', email: '', password: '' });
const error = ref('');
const loading = ref(false);

async function submit() {
  error.value = '';
  const name = form.name.trim();
  const email = form.email.trim();
  const password = form.password;

  if (!name) {
    error.value = 'Nama lengkap wajib diisi';
    return;
  }
  if (!email) {
    error.value = 'Email wajib diisi';
    return;
  }
  if (password.length < 8) {
    error.value = 'Password minimal 8 karakter';
    return;
  }

  loading.value = true;
  try {
    await auth.register({ name, email, password });
    const user = await auth.login(email, password);
    await router.push(homeFor(user.role));
  } catch (err) {
    error.value = err.message || 'Pendaftaran gagal. Silakan coba lagi.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-form">
    <div class="auth-heading">
      <h2>Daftar</h2>
      <p>Buat akun mahasiswa untuk mulai melaporkan kerusakan fasilitas.</p>
    </div>

    <BaseAlert v-if="error" tone="danger">{{ error }}</BaseAlert>

    <form class="auth-form" novalidate @submit.prevent="submit">
      <BaseInput
        v-model="form.name"
        label="Nama lengkap"
        type="text"
        autocomplete="name"
        placeholder="Nama lengkap"
        required
        :disabled="loading"
      />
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
        autocomplete="new-password"
        hint="Minimal 8 karakter dan maksimal 72 byte."
        required
        :disabled="loading"
      />
      <BaseButton type="submit" variant="primary" :loading="loading" block>
        Daftar
      </BaseButton>
    </form>

    <p class="auth-switch">
      Sudah punya akun?
      <RouterLink to="/login">Masuk</RouterLink>
    </p>
  </div>
</template>
