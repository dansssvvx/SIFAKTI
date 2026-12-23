<script setup>
import { computed } from 'vue';

const props = defineProps({
  title: { type: String, required: true },
  items: { type: Array, default: () => [] },
  emptyText: { type: String, default: 'Belum ada data.' },
});

const maxValue = computed(() =>
  Math.max(0, ...props.items.map((item) => Number(item.value) || 0)),
);

function barWidth(value) {
  const numeric = Number(value) || 0;
  if (numeric <= 0 || maxValue.value <= 0) return '0%';
  return `${Math.max(4, (numeric / maxValue.value) * 100)}%`;
}
</script>

<template>
  <section class="card bar-chart">
    <h2 class="card-title">{{ title }}</h2>

    <div v-if="items.length" class="bar-list" role="list" :aria-label="title">
      <div
        v-for="item in items"
        :key="item.label"
        class="bar-row"
        role="listitem"
      >
        <div class="bar-head">
          <span class="bar-label">{{ item.label }}</span>
          <span class="bar-value">{{ item.value }}</span>
        </div>
        <div class="bar-track" aria-hidden="true">
          <span
            class="bar-fill"
            :class="`bar-fill-${item.tone || 'primary'}`"
            :style="{ width: barWidth(item.value) }"
          ></span>
        </div>
      </div>
    </div>

    <p v-else class="bar-empty muted text-small">{{ emptyText }}</p>
  </section>
</template>
