<script setup>
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  label: { type: String, required: true },
  id: { type: String, default: undefined },
  rows: { type: [String, Number], default: 4 },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue']);

const generatedId = useId();
const inputId = computed(() => props.id || `field-${generatedId}`);
const errorId = computed(() => `${inputId.value}-error`);
const hintId = computed(() => `${inputId.value}-hint`);
const describedBy = computed(() => {
  const ids = [];
  if (props.error) ids.push(errorId.value);
  if (props.hint) ids.push(hintId.value);
  return ids.length ? ids.join(' ') : undefined;
});

function handleInput(event) {
  emit('update:modelValue', event.target.value);
}
</script>

<template>
  <div class="field">
    <label
      class="field-label"
      :class="{ 'field-label-required': required }"
      :for="inputId"
    >
      {{ label }}
    </label>
    <textarea
      :id="inputId"
      v-bind="$attrs"
      class="field-control"
      :rows="rows"
      :value="modelValue"
      :required="required"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="handleInput"
    ></textarea>
    <p v-if="error" :id="errorId" class="field-error">{{ error }}</p>
    <p v-if="hint" :id="hintId" class="field-hint">{{ hint }}</p>
  </div>
</template>
