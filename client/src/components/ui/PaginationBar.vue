<script setup>
import { computed } from 'vue';
import BaseButton from './BaseButton.vue';

const props = defineProps({
  page: { type: Number, required: true },
  totalPages: { type: Number, required: true },
  total: { type: Number, default: null },
});

const emit = defineEmits(['update:page']);

const infoText = computed(() => {
  const base = `Halaman ${props.page} dari ${props.totalPages}`;
  return props.total === null ? base : `${base} · ${props.total} data`;
});

function go(target) {
  if (target < 1 || target > props.totalPages || target === props.page) return;
  emit('update:page', target);
}
</script>

<template>
  <nav v-if="totalPages > 1" class="pagination" aria-label="Navigasi halaman">
    <span class="pagination-info">{{ infoText }}</span>
    <div class="pagination-controls">
      <BaseButton
        variant="secondary"
        size="sm"
        :disabled="page <= 1"
        @click="go(page - 1)"
      >
        Sebelumnya
      </BaseButton>
      <BaseButton
        variant="secondary"
        size="sm"
        :disabled="page >= totalPages"
        @click="go(page + 1)"
      >
        Berikutnya
      </BaseButton>
    </div>
  </nav>
</template>
