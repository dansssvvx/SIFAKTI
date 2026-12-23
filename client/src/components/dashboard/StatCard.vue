<script setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import BaseIcon from '../ui/BaseIcon.vue';

const props = defineProps({
  label: { type: String, required: true },
  value: { type: [Number, String], default: 0 },
  tone: { type: String, default: 'neutral' },
  icon: { type: String, default: '' },
  to: { type: [String, Object], default: null },
});

const tag = computed(() => (props.to ? RouterLink : 'div'));
</script>

<template>
  <component
    :is="tag"
    :to="to || undefined"
    class="stat-card"
    :class="[`stat-${tone}`, { 'stat-card-interactive': Boolean(to) }]"
  >
    <span class="stat-card-head">
      <span class="stat-label">{{ label }}</span>
      <span v-if="icon" class="stat-icon" aria-hidden="true">
        <BaseIcon :name="icon" :size="18" />
      </span>
    </span>
    <strong class="stat-value">{{ value }}</strong>
  </component>
</template>
