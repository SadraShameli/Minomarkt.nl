<script setup lang="ts">
import { computed, ref, watch } from "vue";

import Button from "@/components/Button/Button.vue";
import { TextAreaFieldProps } from "@/types";

const props = defineProps<TextAreaFieldProps>();

const draft = ref(props.value);

const isSaving = ref(false);

const isChanged = computed(() => draft.value !== props.value);

watch(
	() => props.value,
	(value) => {
		draft.value = value;
	}
);

const save = async () => {
	isSaving.value = true;
	await props.onSave(draft.value);
	isSaving.value = false;
};
</script>

<template>
  <div class="text-area-field">
    <textarea
      v-model="draft"
      class="text-area-field__input text-body-2"
      rows="4"
      :aria-label="label"
      :placeholder="placeholder"
      :maxlength="maxLength"
      :disabled="isDisabled"
    />
    <div class="text-area-field__footer">
      <span
        class="text-area-field__counter text-body-3"
        aria-live="polite"
      >
        {{ draft.length }}/{{ maxLength }}
      </span>
      <Button
        size="small"
        :is-disabled="isDisabled || !isChanged || isSaving"
        :is-loading="isSaving"
        @click="save"
      >
        {{ saveText }}
      </Button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.text-area-field {
	display: flex;
	flex-direction: column;
	gap: 8px;

	&__input {
		width: 100%;
		min-height: 96px;
		padding: 12px 16px;
		border: 1px solid var(--gray-border);
		border-radius: 8px;
		color: var(--dark);
		resize: vertical;
		transition: border-color 0.15s ease;

		&::placeholder {
			color: var(--gray);
		}

		&:focus {
			border-color: var(--primary);
			box-shadow: 0 0 0 1px var(--primary);
			outline: none;
		}

		&:disabled {
			background: var(--gray-light);
			cursor: not-allowed;
			pointer-events: auto;
		}
	}

	&__footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	&__counter {
		color: var(--gray);
		font-variant-numeric: tabular-nums;
	}
}
</style>
