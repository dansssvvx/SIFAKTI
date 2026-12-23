<script setup>
import { computed } from 'vue';
import { statusLabel, statusTone } from '../../lib/status.js';
import BaseBadge from './BaseBadge.vue';

const props = defineProps({
  status: { type: String, required: true },
  label: { type: String, default: '' },
});

const text = computed(() => props.label || statusLabel(props.status));
const tone = computed(() => statusTone(props.status));
</script>

<template>
  <BaseBadge :tone="tone" :data-status="status">{{ text }}</BaseBadge>
</template>
