<script setup>
import { formatDateTime } from '../../lib/format.js';
import { ROLE_LABELS, statusLabel } from '../../lib/status.js';
import ImageGallery from './ImageGallery.vue';

defineProps({
  updates: { type: Array, default: () => [] },
});

function transitionLabel(update) {
  if (!update.fromStatus) return 'Laporan dibuat';
  return `${statusLabel(update.fromStatus)} → ${statusLabel(update.toStatus)}`;
}
</script>

<template>
  <ol v-if="updates.length" class="timeline">
    <li v-for="update in updates" :key="update.id" class="timeline-item">
      <span class="timeline-marker" aria-hidden="true"></span>
      <div class="timeline-content">
        <div class="timeline-head">
          <strong class="timeline-action">{{ transitionLabel(update) }}</strong>
          <time class="timeline-time" :datetime="update.createdAt">
            {{ formatDateTime(update.createdAt) }}
          </time>
        </div>
        <p class="timeline-actor">
          {{ update.actor?.name ?? '-' }}
          <span>· {{ ROLE_LABELS[update.actor?.role] ?? update.actor?.role ?? '-' }}</span>
        </p>
        <p v-if="update.note" class="timeline-note">{{ update.note }}</p>
        <ImageGallery
          v-if="update.attachments?.length"
          :attachments="update.attachments"
        />
      </div>
    </li>
  </ol>
  <p v-else class="muted">Belum ada riwayat perubahan.</p>
</template>
