<script setup>
import { computed } from 'vue';
import { formatDateTime } from '../../lib/format.js';

defineProps({
  attachments: { type: Array, default: () => [] },
});
</script>

<template>
  <div v-if="attachments.length" class="gallery">
    <a
      v-for="(attachment, index) in attachments"
      :key="attachment.id"
      :href="attachment.url"
      class="gallery-link"
      target="_blank"
      rel="noopener"
      :aria-label="`Buka foto ${index + 1} (${formatDateTime(attachment.createdAt)})`"
    >
      <img :src="attachment.url" :alt="`Foto laporan ${index + 1}`" />
    </a>
  </div>
</template>
