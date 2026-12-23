<script setup>
import { computed } from 'vue';
import BaseIcon from './BaseIcon.vue';

const props = defineProps({
  tone: { type: String, default: 'info' },
  title: { type: String, default: '' },
  dismissible: { type: Boolean, default: false },
});

const emit = defineEmits(['dismiss']);

const iconName = computed(() => {
  if (props.tone === 'success') return 'check';
  if (props.tone === 'warning' || props.tone === 'danger') return 'alert';
  return 'alert';
});
</script>

<template>
  <div class="alert" :class="`alert-${tone}`" role="alert">
    <span class="alert-icon" aria-hidden="true">
      <BaseIcon :name="iconName" :size="18" />
    </span>
    <div class="alert-content">
      <strong v-if="title">{{ title }}</strong>
      <slot />
    </div>
    <button
      v-if="dismissible"
      type="button"
      class="alert-close"
      aria-label="Tutup pemberitahuan"
      @click="emit('dismiss')"
    >
      <BaseIcon name="close" :size="16" />
    </button>
  </div>
</template>
