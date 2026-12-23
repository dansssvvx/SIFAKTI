<script setup>
import BaseIcon from './BaseIcon.vue';

defineProps({
  title: { type: String, default: 'Belum ada data' },
  description: { type: String, default: '' },
  icon: { type: String, default: 'list' },
});
</script>

<template>
  <div class="empty-state">
    <span class="empty-state-icon" aria-hidden="true">
      <BaseIcon :name="icon" :size="22" />
    </span>
    <h2 class="empty-state-title">{{ title }}</h2>
    <p v-if="description" class="empty-state-description">{{ description }}</p>
    <div v-if="$slots.actions" class="empty-state-actions">
      <slot name="actions" />
    </div>
    <slot />
  </div>
</template>
