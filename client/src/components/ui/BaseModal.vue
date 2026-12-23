<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import BaseIcon from './BaseIcon.vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: '' },
  size: { type: String, default: 'md' },
});

const emit = defineEmits(['update:open', 'close']);

const dialogRef = ref(null);
let previousOverflow = '';

function close() {
  emit('update:open', false);
  emit('close');
}

function handleKeydown(event) {
  if (event.key === 'Escape' && props.open) {
    close();
  }
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      await nextTick();
      dialogRef.value?.focus();
    } else {
      document.body.style.overflow = previousOverflow;
    }
  },
);

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
  if (props.open) {
    document.body.style.overflow = previousOverflow;
  }
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" @click.self="close">
      <div
        ref="dialogRef"
        class="modal"
        :class="size !== 'md' ? `modal-${size}` : null"
        role="dialog"
        aria-modal="true"
        :aria-label="title || 'Dialog'"
        tabindex="-1"
      >
        <div class="modal-header">
          <h2 class="modal-title">
            <slot name="title">{{ title }}</slot>
          </h2>
          <button type="button" class="modal-close" aria-label="Tutup" @click="close">
            <BaseIcon name="close" :size="18" />
          </button>
        </div>
        <div class="modal-body">
          <slot />
        </div>
        <div v-if="$slots.footer" class="modal-footer">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
