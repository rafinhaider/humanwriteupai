<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	
	// Error state component with improved copy
	export let message: string = 'Something went wrong. Please try again.';
	export let title: string = 'Oops!';
	export let retryable: boolean = false;
	export let variant: 'default' | 'inline' | 'banner' | 'empty' = 'default';
	export let suggestion: string = '';
	
	const dispatch = createEventDispatcher<{ retry: void }>();
	
	function handleRetry() {
		dispatch('retry');
	}
	
	// Generate helpful suggestion based on error type
	$: helpText = suggestion || getDefaultSuggestion(message);
	
	function getDefaultSuggestion(errorMsg: string): string {
		const msg = errorMsg.toLowerCase();
		if (msg.includes('network') || msg.includes('connection') || msg.includes('fetch')) {
			return 'Check your internet connection and try again.';
		}
		if (msg.includes('timeout')) {
			return 'The server is taking too long. Try again in a moment.';
		}
		if (msg.includes('rate limit') || msg.includes('limit')) {
			return 'You\'ve reached your usage limit. Upgrade or wait for it to reset.';
		}
		if (msg.includes('unauthorized') || msg.includes('login')) {
			return 'You may need to sign in again.';
		}
		return '';
	}
</script>

{#if variant === 'inline'}
	<span class="error-inline" role="alert">
		<svg class="error-icon-inline" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<circle cx="12" cy="12" r="10"></circle>
			<line x1="12" y1="8" x2="12" y2="12"></line>
			<line x1="12" y1="16" x2="12.01" y2="16"></line>
		</svg>
		<span class="error-text-inline">{message}</span>
	</span>
{:else if variant === 'banner'}
	<div class="error-banner" role="alert">
		<svg class="error-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<circle cx="12" cy="12" r="10"></circle>
			<line x1="12" y1="8" x2="12" y2="12"></line>
			<line x1="12" y1="16" x2="12.01" y2="16"></line>
		</svg>
		<div class="error-banner-content">
			<p class="error-message">{message}</p>
			{#if helpText}
				<p class="error-suggestion">{helpText}</p>
			{/if}
		</div>
		{#if retryable}
			<button class="retry-btn-small" on:click={handleRetry}>
				<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="23 4 23 10 17 10"></polyline>
					<path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
				</svg>
				Retry
			</button>
		{/if}
	</div>
{:else if variant === 'empty'}
	<div class="error-empty" role="status">
		<div class="empty-icon-container">
			<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
				<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
				<polyline points="17 8 12 3 7 8"></polyline>
				<line x1="12" y1="3" x2="12" y2="15"></line>
			</svg>
		</div>
		<h3 class="empty-title">{title}</h3>
		<p class="empty-message">{message}</p>
		{#if helpText}
			<p class="empty-suggestion">{helpText}</p>
		{/if}
	</div>
{:else}
	<div class="error-state" role="alert">
		<div class="error-icon-container">
			<svg class="error-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<circle cx="12" cy="12" r="10"></circle>
				<line x1="12" y1="8" x2="12" y2="12"></line>
				<line x1="12" y1="16" x2="12.01" y2="16"></line>
			</svg>
		</div>
		<h3 class="error-title">{title}</h3>
		<p class="error-message">{message}</p>
		{#if helpText}
			<p class="error-suggestion">{helpText}</p>
		{/if}
		{#if retryable}
			<button class="retry-btn" on:click={handleRetry}>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="23 4 23 10 17 10"></polyline>
					<path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
				</svg>
				Try Again
			</button>
		{/if}
	</div>
{/if}

<style>
	/* Default error state */
	.error-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-3);
		padding: var(--space-12);
		text-align: center;
		min-height: 200px;
		animation: fadeInUp 0.3s ease-out;
	}
	
	.error-icon-container {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 72px;
		height: 72px;
		background: linear-gradient(135deg, rgba(255, 69, 58, 0.15) 0%, rgba(255, 69, 58, 0.05) 100%);
		border-radius: var(--radius-full);
		color: var(--color-error);
		margin-bottom: var(--space-2);
	}
	
	.error-title {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		margin: 0;
	}
	
	.error-message {
		font-size: var(--font-size-base);
		color: var(--color-text-secondary);
		margin: 0;
		max-width: 400px;
		line-height: var(--line-height-relaxed);
	}
	
	.error-suggestion {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
		max-width: 400px;
	}
	
	.retry-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-5);
		font-family: var(--font-family);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-accent);
		background: var(--color-accent-light);
		border: none;
		border-radius: var(--radius-full);
		cursor: pointer;
		transition: all var(--transition-fast);
		margin-top: var(--space-2);
	}
	
	.retry-btn:hover {
		background: rgba(0, 113, 227, 0.15);
		transform: translateY(-1px);
	}
	
	.retry-btn:active {
		transform: translateY(0) scale(0.98);
	}
	
	.retry-btn:focus-visible {
		outline: none;
		box-shadow: 0 0 0 3px var(--color-accent-light), 0 0 0 1px var(--color-accent);
	}
	
	/* Banner variant */
	.error-banner {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-4);
		background: rgba(255, 69, 58, 0.06);
		border: 1px solid rgba(255, 69, 58, 0.15);
		border-radius: var(--radius-xl);
		animation: fadeIn 0.2s ease-out;
	}
	
	.error-banner .error-icon {
		flex-shrink: 0;
		color: var(--color-error);
		margin-top: 2px;
	}
	
	.error-banner-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	
	.error-banner .error-message {
		font-size: var(--font-size-sm);
		text-align: left;
		line-height: var(--line-height-snug);
	}
	
	.error-banner .error-suggestion {
		font-size: var(--font-size-xs);
	}
	
	.retry-btn-small {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		padding: var(--space-2) var(--space-3);
		font-family: var(--font-family);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		color: var(--color-error);
		background: transparent;
		border: 1px solid rgba(255, 69, 58, 0.25);
		border-radius: var(--radius-md);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.retry-btn-small:hover {
		background: rgba(255, 69, 58, 0.08);
		border-color: rgba(255, 69, 58, 0.35);
	}
	
	.retry-btn-small:active {
		transform: scale(0.98);
	}
	
	/* Empty state variant */
	.error-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-3);
		padding: var(--space-12);
		text-align: center;
		min-height: 200px;
	}
	
	.empty-icon-container {
		color: var(--color-text-tertiary);
		opacity: 0.4;
		margin-bottom: var(--space-2);
	}
	
	.empty-title {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	.empty-message {
		font-size: var(--font-size-base);
		color: var(--color-text-tertiary);
		margin: 0;
		max-width: 320px;
	}
	
	.empty-suggestion {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	/* Inline variant */
	.error-inline {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
	}
	
	.error-icon-inline {
		color: var(--color-error);
	}
	
	.error-text-inline {
		font-size: var(--font-size-sm);
		color: var(--color-error);
	}
	
	/* Animations */
	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	
	@keyframes fadeInUp {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	
	@media (prefers-reduced-motion: reduce) {
		.error-state,
		.error-banner {
			animation: none;
		}
	}
</style>
