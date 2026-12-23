<template>
  <div class="auth-shell">
    <div class="auth-wrapper">
      <div class="auth-brand">
        <span class="brand-mark" aria-hidden="true">SF</span>
        <div>
          <h1 class="auth-brand-name">SIFAKTI</h1>
          <p class="auth-brand-tagline">Pelaporan Kerusakan Fasilitas</p>
        </div>
      </div>
      <div class="card auth-card">
        <RouterView />
      </div>
      <p class="auth-note">
        Prototipe akademik untuk Fakultas Teknik Universitas Mataram. Bukan sistem resmi
        universitas dan tidak terintegrasi dengan layanan akademik kampus.
      </p>
    </div>
  </div>
</template>
