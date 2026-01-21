<script lang="ts">
	// Word counter component - standalone display
	export let currentWords: number = 0;
	export let maxWords: number | null = null;
	export let showLabel: boolean = true;
	export let size: 'sm' | 'md' | 'lg' = 'md';
	
	$: isOverLimit = maxWords !== null && currentWords > maxWords;
	$: percentage = maxWords ? Math.min((currentWords / maxWords) * 100, 100) : 0;
	$: isNearLimit = maxWords !== null && percentage >= 80 && !isOverLimit;
</script>

<div class="word-counter size-{size}" class:error={isOverLimit} class:warning={isNearLimit}>
	<div class="counter-display">
		<span class="current">{currentWords}</span>
		{#if maxWords !== null}
			<span class="separator">/</span>
			<span class="max">{maxWords}</span>
		{/if}
		{#if showLabel}
			<span class="label">words</span>
		{/if}
	</div>
	
	{#if maxWords !== null}
		<div class="progress-bar">
			<div 
				class="progress-fill" 
				class:warning={isNearLimit}
				class:error={isOverLimit}
				style="width: {percentage}%"
			></div>
		</div>
	{/if}
</div>

<style>
	.word-counter {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	
	.counter-display {
		display: flex;
		align-items: baseline;
		gap: var(--space-1);
	}
	
	.current {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
	}
	
	.separator,
	.max,
	.label {
		color: var(--color-text-tertiary);
	}
	
	.word-counter.error .current {
		color: var(--color-error);
	}
	
	.word-counter.warning .current {
		color: var(--color-warning);
	}
	
	/* Sizes */
	.size-sm .counter-display {
		font-size: var(--font-size-xs);
	}
	
	.size-md .counter-display {
		font-size: var(--font-size-sm);
	}
	
	.size-lg .counter-display {
		font-size: var(--font-size-base);
	}
	
	.size-lg .current {
		font-size: var(--font-size-lg);
	}
	
	/* Progress bar */
	.progress-bar {
		width: 100%;
		height: 4px;
		background: rgba(0, 0, 0, 0.06);
		border-radius: var(--radius-full);
		overflow: hidden;
	}
	
	.progress-fill {
		height: 100%;
		background: var(--color-accent);
		border-radius: var(--radius-full);
		transition: width var(--transition-base), background-color var(--transition-fast);
	}
	
	.progress-fill.warning {
		background: var(--color-warning);
	}
	
	.progress-fill.error {
		background: var(--color-error);
	}
</style>
