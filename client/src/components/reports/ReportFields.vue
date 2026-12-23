<script setup>
import { computed } from 'vue';
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({ title: '', description: '', categoryId: '', locationId: '' }),
  },
  categories: { type: Array, default: () => [] },
  locations: { type: Array, default: () => [] },
  errors: { type: Object, default: () => ({}) },
  disabled: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue']);

const categoryOptions = computed(() =>
  props.categories
    .filter((category) => category.isActive)
    .map((category) => ({ value: String(category.id), label: category.name })),
);

const locationOptions = computed(() =>
  props.locations
    .filter((location) => location.isActive)
    .map((location) => ({
      value: String(location.id),
      label: `${location.name} — ${location.building}`,
    })),
);

function update(field, value) {
  emit('update:modelValue', { ...props.modelValue, [field]: value });
}
</script>

<template>
  <div class="form-grid">
    <div class="field-full">
      <BaseInput
        :model-value="modelValue.title"
        label="Judul laporan"
        placeholder="Contoh: Proyektor ruang kelas rusak"
        maxlength="120"
        required
        :disabled="disabled"
        :error="errors?.title"
        @update:model-value="update('title', $event)"
      />
    </div>

    <div class="field-full">
      <BaseTextarea
        :model-value="modelValue.description"
        label="Deskripsi"
        placeholder="Jelaskan kerusakan fasilitas dan kondisi di lokasi."
        :rows="4"
        maxlength="2000"
        hint="10–2000 karakter."
        required
        :disabled="disabled"
        :error="errors?.description"
        @update:model-value="update('description', $event)"
      />
    </div>

    <BaseSelect
      :model-value="modelValue.categoryId"
      label="Kategori"
      placeholder="Pilih kategori"
      :options="categoryOptions"
      required
      :disabled="disabled"
      :error="errors?.categoryId"
      @update:model-value="update('categoryId', $event)"
    />

    <BaseSelect
      :model-value="modelValue.locationId"
      label="Lokasi"
      placeholder="Pilih lokasi"
      :options="locationOptions"
      required
      :disabled="disabled"
      :error="errors?.locationId"
      @update:model-value="update('locationId', $event)"
    />
  </div>
</template>
