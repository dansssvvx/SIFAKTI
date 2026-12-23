<script setup>
import { ref } from 'vue';
import { api } from '../../lib/api.js';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseIcon from '../ui/BaseIcon.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';

const props = defineProps({
  reportId: { type: Number, required: true },
});

const emit = defineEmits(['submitted']);

const RATINGS = [1, 2, 3, 4, 5];

const rating = ref(0);
const comment = ref('');
const formError = ref('');
const ratingError = ref('');
const commentError = ref('');
const submitting = ref(false);

function clearErrors() {
  formError.value = '';
  ratingError.value = '';
  commentError.value = '';
}

function handleRatingChange() {
  if (ratingError.value) ratingError.value = '';
}

function handleCommentInput(value) {
  comment.value = value;
  if (commentError.value) commentError.value = '';
}

async function submit() {
  if (submitting.value) return;
  clearErrors();

  const trimmedComment = comment.value.trim();
  const errors = {};
  if (!Number.isInteger(rating.value) || rating.value < 1 || rating.value > 5) {
    errors.rating = 'Pilih rating 1 sampai 5 terlebih dahulu.';
  }
  if (trimmedComment.length > 1000) {
    errors.comment = 'Komentar maksimal 1000 karakter.';
  }
  if (Object.keys(errors).length > 0) {
    ratingError.value = errors.rating ?? '';
    commentError.value = errors.comment ?? '';
    formError.value = 'Lengkapi penilaian yang ditandai.';
    return;
  }

  const body = { rating: Number(rating.value) };
  if (trimmedComment) body.comment = trimmedComment;

  submitting.value = true;
  try {
    const data = await api(`/reports/${props.reportId}/feedback`, {
      method: 'POST',
      body,
    });
    emit('submitted', data.feedback);
  } catch (err) {
    formError.value = err.message || 'Gagal mengirim penilaian.';
    const field = err.details?.field;
    if (field === 'rating') ratingError.value = err.message;
    if (field === 'comment') commentError.value = err.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <form class="feedback-form stack-sm" novalidate @submit.prevent="submit">
    <BaseAlert v-if="formError" tone="danger" title="Gagal mengirim penilaian">
      {{ formError }}
    </BaseAlert>

    <fieldset class="rating-field">
      <legend class="field-label field-label-required">Rating</legend>
      <div class="rating-options">
        <label
          v-for="value in RATINGS"
          :key="value"
          class="rating-option"
          :class="{
            'is-filled': rating >= value,
            'is-selected': rating === value,
          }"
        >
          <input
            v-model="rating"
            class="rating-input"
            type="radio"
            name="feedback-rating"
            :value="value"
            :aria-label="`Bintang ${value}`"
            :disabled="submitting"
            @change="handleRatingChange"
          />
          <span class="rating-visual" aria-hidden="true">
            <BaseIcon name="star" :size="17" />
            <span>{{ value }}</span>
          </span>
        </label>
      </div>
      <p v-if="ratingError" class="field-error">{{ ratingError }}</p>
    </fieldset>

    <BaseTextarea
      :model-value="comment"
      label="Komentar"
      placeholder="Ceritakan pengalaman Anda mengenai penanganan laporan ini."
      :rows="3"
      maxlength="1000"
      hint="Opsional, maksimal 1000 karakter."
      :disabled="submitting"
      :error="commentError"
      @update:model-value="handleCommentInput"
    />

    <div class="form-actions feedback-actions">
      <BaseButton type="submit" variant="primary" :loading="submitting">
        Kirim penilaian
      </BaseButton>
    </div>
  </form>
</template>
