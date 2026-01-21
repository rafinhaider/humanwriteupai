<script lang="ts">
	// Loading state component with glass shimmer effect
	export let message: string = 'Processing...';
	export let showSpinner: boolean = true;
	export let variant: 'default' | 'skeleton' | 'inline' | 'card' = 'default';
	export let lines: number = 3;
</script>

{#if variant === 'skeleton'}
	<div class="loading-skeleton" role="status" aria-label="Loading content">
		{#each Array(lines) as _, i}
			<div 
				class="skeleton-line" 
				style="width: {Math.max(40, 100 - (i * 20))}%; animation-delay: {i * 0.08}s"
			></div>
		{/each}
		<span class="sr-only">Loading...</span>
	</div>
{:else if variant === 'card'}
	<div class="loading-card" role="status" aria-label="Loading content">
		<div class="skeleton-card-content">
			<div class="skeleton-header">
				<div class="skeleton-avatar"></div>
				<div class="skeleton-title-group">
					<div class="skeleton-title"></div>
					<div class="skeleton-subtitle"></div>
				</div>
			</div>
			<div class="skeleton-body">
				{#each Array(lines) as _, i}
					<div 
						class="skeleton-line" 
						style="width: {Math.max(50, 100 - (i * 15))}%; animation-delay: {i * 0.08}s"
					></div>
				{/each}
			</div>
		</div>
		<span class="sr-only">Loading...</span>
	</div>
{:else if variant === 'inline'}
	<span class="loading-inline" role="status">
		{#if showSpinner}
			<span class="spinner-inline"></span>
		{/if}
		<span class="loading-text">{message}</span>
	</span>
{:else}
	<div class="loading-state" role="status">
		{#if showSpinner}
			<div class="spinner-container">
				<div class="spinner"></div>
				<div class="spinner-glow"></div>
			</div>
		{/if}
		<p class="loading-message">{message}</p>
	</div>
{/if}

<style>
	/* Screen reader only */
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
	
	/* Default loading state */
	.loading-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-4);
		padding: var(--space-12);
		min-height: 200px;
		animation: fadeIn 0.2s ease-out;
	}
	
	.spinner-container {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	
	.spinner {
		width: 40px;
		height: 40px;
		border: 3px solid rgba(0, 0, 0, 0.06);
		border-top-color: var(--color-accent);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	
	.spinner-glow {
		position: absolute;
		width: 48px;
		height: 48px;
		background: radial-gradient(circle, var(--color-accent-light) 0%, transparent 70%);
		border-radius: 50%;
		animation: pulse 2s ease-in-out infinite;
		opacity: 0.5;
	}
	
	.loading-message {
		font-size: var(--font-size-base);
		color: var(--color-text-secondary);
		text-align: center;
		margin: 0;
		animation: fadeIn 0.3s ease-out 0.1s both;
	}
	
	/* Skeleton loading */
	.loading-skeleton {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-4);
	}
	
	.skeleton-line {
		height: 16px;
		background: linear-gradient(
			90deg,
			rgba(0, 0, 0, 0.04) 0%,
			rgba(0, 0, 0, 0.08) 25%,
			rgba(0, 0, 0, 0.12) 50%,
			rgba(0, 0, 0, 0.08) 75%,
			rgba(0, 0, 0, 0.04) 100%
		);
		background-size: 400% 100%;
		border-radius: var(--radius-md);
		animation: shimmer 1.8s ease-in-out infinite;
	}
	
	/* Card skeleton variant */
	.loading-card {
		padding: var(--space-6);
		background: var(--glass-bg);
		border-radius: var(--radius-2xl);
		min-height: 200px;
	}
	
	.skeleton-card-content {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}
	
	.skeleton-header {
		display: flex;
		align-items: center;
		gap: var(--space-4);
	}
	
	.skeleton-avatar {
		width: 48px;
		height: 48px;
		background: linear-gradient(
			90deg,
			rgba(0, 0, 0, 0.04) 0%,
			rgba(0, 0, 0, 0.08) 50%,
			rgba(0, 0, 0, 0.04) 100%
		);
		background-size: 400% 100%;
		border-radius: var(--radius-full);
		animation: shimmer 1.8s ease-in-out infinite;
	}
	
	.skeleton-title-group {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	
	.skeleton-title {
		height: 20px;
		width: 60%;
		background: linear-gradient(
			90deg,
			rgba(0, 0, 0, 0.06) 0%,
			rgba(0, 0, 0, 0.1) 50%,
			rgba(0, 0, 0, 0.06) 100%
		);
		background-size: 400% 100%;
		border-radius: var(--radius-md);
		animation: shimmer 1.8s ease-in-out infinite;
	}
	
	.skeleton-subtitle {
		height: 14px;
		width: 40%;
		background: linear-gradient(
			90deg,
			rgba(0, 0, 0, 0.04) 0%,
			rgba(0, 0, 0, 0.08) 50%,
			rgba(0, 0, 0, 0.04) 100%
		);
		background-size: 400% 100%;
		border-radius: var(--radius-sm);
		animation: shimmer 1.8s ease-in-out infinite;
		animation-delay: 0.1s;
	}
	
	.skeleton-body {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	
	/* Inline loading */
	.loading-inline {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}
	
	.spinner-inline {
		width: 14px;
		height: 14px;
		border: 2px solid rgba(0, 0, 0, 0.08);
		border-top-color: var(--color-accent);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	
	.loading-text {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
	
	/* Animations */
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	
	@keyframes shimmer {
		0% {
			background-position: 100% 0;
		}
		100% {
			background-position: -100% 0;
		}
	}
	
	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	
	@keyframes pulse {
		0%, 100% {
			opacity: 0.5;
			transform: scale(1);
		}
		50% {
			opacity: 0.3;
			transform: scale(1.1);
		}
	}
	
	/* Reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.spinner,
		.spinner-inline {
			animation: none;
		}
		
		.skeleton-line,
		.skeleton-avatar,
		.skeleton-title,
		.skeleton-subtitle {
			animation: pulse 2s ease-in-out infinite;
		}
	}
</style>
