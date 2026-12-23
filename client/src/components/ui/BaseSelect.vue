<script setup>
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });

const props = defineProps({
  modelValue: { type: [String, Number, null], default: '' },
  label: { type: String, required: true },
  id: { type: String, default: undefined },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: '' },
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

const normalizedOptions = computed(() =>
  props.options.map((option) =>
    option !== null && typeof option === 'object'
      ? option
      : { value: option, label: String(option) },
  ),
);

const selectValue = computed(() =>
  props.modelValue === null || props.modelValue === undefined
    ? ''
    : String(props.modelValue),
);

function handleChange(event) {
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
    <select
      :id="inputId"
      v-bind="$attrs"
      class="field-control"
      :value="selectValue"
      :required="required"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @change="handleChange"
    >
      <option v-if="placeholder" value="">{{ placeholder }}</option>
      <option
        v-for="option in normalizedOptions"
        :key="String(option.value)"
        :value="String(option.value)"
        :disabled="option.disabled"
      >
        {{ option.label }}
      </option>
    </select>
    <p v-if="error" :id="errorId" class="field-error">{{ error }}</p>
    <p v-if="hint" :id="hintId" class="field-hint">{{ hint }}</p>
  </div>
</template>
