<script setup>
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseIcon from '../ui/BaseIcon.vue';

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 3 },
  label: { type: String, default: 'Foto' },
  hint: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue']);

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024;
const inputId = `upload-${useId()}`;
const fileInput = ref(null);
const error = ref('');
const previews = ref([]);

const countLabel = computed(
  () => `${props.modelValue.length} dari ${props.max} foto dipilih`,
);

function revokePreviews() {
  for (const preview of previews.value) {
    URL.revokeObjectURL(preview.url);
  }
}

watch(
  () => props.modelValue,
  (files) => {
    revokePreviews();
    previews.value = (files ?? []).map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file),
    }));
  },
  { immediate: true },
);

onBeforeUnmount(revokePreviews);

function handleChange(event) {
  error.value = '';
  const selected = Array.from(event.target.files ?? []);
  event.target.value = '';
  if (selected.length === 0) return;

  const existing = props.modelValue ?? [];
  const accepted = [];
  let message = '';

  for (const file of selected) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      message = 'Format foto harus JPEG, PNG, atau WebP.';
      continue;
    }
    if (file.size > MAX_SIZE) {
      message = `Ukuran ${file.name} melebihi batas 5 MB.`;
      continue;
    }
    accepted.push(file);
  }

  const remaining = Math.max(0, props.max - existing.length);
  if (accepted.length > remaining && !message) {
    message = `Maksimal ${props.max} foto.`;
  }
  if (message) {
    error.value = message;
  }

  if (accepted.length > 0 && remaining > 0) {
    emit('update:modelValue', [...existing, ...accepted.slice(0, remaining)]);
  }
}

function removeAt(index) {
  error.value = '';
  emit(
    'update:modelValue',
    props.modelValue.filter((_, current) => current !== index),
  );
}
</script>

<template>
  <div class="field uploader">
    <label class="field-label" :for="inputId">{{ label }}</label>
    <input
      :id="inputId"
      ref="fileInput"
      class="field-control uploader-input"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple
      :aria-describedby="`${inputId}-hint`"
      @change="handleChange"
    />
    <p :id="`${inputId}-hint`" class="field-hint">
      {{ hint || 'Format JPEG, PNG, atau WebP, maksimal 5 MB per foto.' }}
      · {{ countLabel }}
    </p>
    <p v-if="min > 0 && modelValue.length < min" class="field-hint">
      Minimal {{ min }} foto.
    </p>

    <BaseAlert v-if="error" tone="danger">{{ error }}</BaseAlert>

    <ul v-if="previews.length" class="uploader-previews">
      <li v-for="(preview, index) in previews" :key="preview.url" class="uploader-preview">
        <img :src="preview.url" :alt="`Pratinjau foto ${index + 1}`" />
        <button
          type="button"
          class="uploader-remove"
          :aria-label="`Hapus foto ${index + 1}`"
          @click="removeAt(index)"
        >
          <BaseIcon name="close" :size="14" />
        </button>
      </li>
    </ul>
  </div>
</template>
