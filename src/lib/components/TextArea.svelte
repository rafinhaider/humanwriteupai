<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	
	// Props
	export let value: string = '';
	export let placeholder: string = 'Enter your text here...';
	export let disabled: boolean = false;
	export let maxWords: number | null = null;
	export let minWords: number = 0;
	export let rows: number = 8;
	export let id: string = '';
	export let label: string = '';
	export let readonly: boolean = false;
	
	const dispatch = createEventDispatcher<{
		input: { value: string; wordCount: number };
		wordCountChange: number;
	}>();
	
	// Reactive word count
	$: wordCount = countWords(value);
	$: isOverLimit = maxWords !== null && wordCount > maxWords;
	$: isUnderMin = wordCount < minWords;
	
	function countWords(text: string): number {
		if (!text || !text.trim()) return 0;
		return text.trim().split(/\s+/).filter(word => word.length > 0).length;
	}
	
	function handleInput(event: Event) {
		const target = event.target as HTMLTextAreaElement;
		value = target.value;
		dispatch('input', { value, wordCount });
		dispatch('wordCountChange', wordCount);
	}
</script>

<div class="textarea-wrapper" class:disabled class:error={isOverLimit}>
	{#if label}
		<label for={id} class="textarea-label">{label}</label>
	{/if}
	
	<textarea
		{id}
		class="textarea"
		class:error={isOverLimit}
		{placeholder}
		{disabled}
		{rows}
		{readonly}
		bind:value
		on:input={handleInput}
		aria-invalid={isOverLimit}
		aria-describedby={maxWords ? `${id}-counter` : undefined}
	></textarea>
	
	<div class="textarea-footer">
		<div class="word-count" id={id ? `${id}-counter` : undefined} class:error={isOverLimit} class:warning={isUnderMin && !isOverLimit}>
			<span class="count">{wordCount}</span>
			{#if maxWords !== null}
				<span class="separator">/</span>
				<span class="limit">{maxWords}</span>
			{/if}
			<span class="label">words</span>
		</div>
	</div>
</div>

<style>
	.textarea-wrapper {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	
	.textarea-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
	}
	
	.textarea {
		width: 100%;
		padding: var(--space-4);
		font-family: var(--font-family);
		font-size: var(--font-size-base);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-primary);
		background: var(--color-bg-secondary);
		border: 1px solid rgba(0, 0, 0, 0.1);
		border-radius: var(--radius-xl);
		resize: vertical;
		transition: all var(--transition-fast), box-shadow var(--transition-base);
		min-height: 160px;
		-webkit-appearance: none;
	}
	
	.textarea:hover:not(:focus):not(:disabled):not([readonly]) {
		border-color: rgba(0, 0, 0, 0.18);
	}
	
	.textarea:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 3px var(--color-accent-light), 0 2px 8px rgba(0, 113, 227, 0.08);
	}
	
	.textarea::placeholder {
		color: var(--color-text-tertiary);
		transition: color var(--transition-fast);
	}
	
	.textarea:focus::placeholder {
		color: var(--color-text-secondary);
	}
	
	.textarea.error {
		border-color: var(--color-error);
	}
	
	.textarea.error:focus {
		box-shadow: 0 0 0 3px rgba(255, 69, 58, 0.12), 0 2px 8px rgba(255, 69, 58, 0.08);
	}
	
	.textarea:disabled {
		opacity: 0.6;
		cursor: not-allowed;
		background: var(--color-bg-tertiary);
	}
	
	.textarea[readonly] {
		background: var(--color-bg-tertiary);
		cursor: default;
		border-color: rgba(0, 0, 0, 0.06);
	}
	
	.textarea-footer {
		display: flex;
		justify-content: flex-end;
	}
	
	.word-count {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.word-count .count {
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
	}
	
	.word-count.error .count {
		color: var(--color-error);
	}
	
	.word-count.warning .count {
		color: var(--color-warning);
	}
	
	.word-count .separator {
		color: var(--color-text-tertiary);
	}
	
	.disabled {
		pointer-events: none;
	}
</style>
