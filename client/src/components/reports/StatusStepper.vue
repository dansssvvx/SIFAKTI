<script setup>
import { computed } from 'vue';
import BaseIcon from '../ui/BaseIcon.vue';

const props = defineProps({
  status: { type: String, required: true },
});

const STEPS = [
  { status: 'PENDING', label: 'Diajukan' },
  { status: 'VERIFIED', label: 'Terverifikasi' },
  { status: 'ASSIGNED', label: 'Ditugaskan' },
  { status: 'IN_PROGRESS', label: 'Ditangani' },
  { status: 'COMPLETED', label: 'Selesai' },
];

const isRejected = computed(() => props.status === 'REJECTED');
const currentIndex = computed(() => {
  const index = STEPS.findIndex((step) => step.status === props.status);
  return index === -1 ? 0 : index;
});

function stepClass(index) {
  if (index < currentIndex.value) return 'done';
  if (index === currentIndex.value) return 'current';
  return 'upcoming';
}
</script>

<template>
  <div v-if="isRejected" class="stepper-rejected">
    <BaseIcon name="alert" :size="20" />
    <div>
      <strong>Ditolak</strong>
      <small>Laporan ditolak dan tidak dapat diproses lebih lanjut.</small>
    </div>
  </div>

  <ol v-else class="stepper" aria-label="Tahapan laporan">
    <li
      v-for="(step, index) in STEPS"
      :key="step.status"
      class="stepper-step"
      :class="stepClass(index)"
      :aria-current="index === currentIndex ? 'step' : undefined"
    >
      <span class="stepper-dot" aria-hidden="true">
        <BaseIcon v-if="index < currentIndex" name="check" :size="14" />
        <template v-else>{{ index + 1 }}</template>
      </span>
      <span class="stepper-label">{{ step.label }}</span>
    </li>
  </ol>
</template>
