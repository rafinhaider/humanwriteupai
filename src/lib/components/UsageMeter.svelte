<script lang="ts">
	// Usage meter component (daily/monthly)
	export let used: number = 0;
	export let limit: number = 0;
	export let period: 'daily' | 'monthly' = 'daily';
	export let loading: boolean = false;
	export let compact: boolean = false;
	
	$: percentage = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
	$: remaining = Math.max(limit - used, 0);
	$: isNearLimit = percentage >= 80 && percentage < 100;
	$: isAtLimit = used >= limit;
	
	$: periodLabel = period === 'daily' ? 'today' : 'this month';
</script>

<div class="usage-meter" class:compact class:loading>
	{#if loading}
		<div class="loading-skeleton">
			<div class="skeleton-text"></div>
			<div class="skeleton-bar"></div>
		</div>
	{:else}
		<div class="usage-header">
			<div class="usage-label">
				<span class="label-text">Words used {periodLabel}</span>
			</div>
			<div class="usage-numbers">
				<span class="used" class:warning={isNearLimit} class:error={isAtLimit}>{used.toLocaleString()}</span>
				<span class="separator">/</span>
				<span class="limit">{limit.toLocaleString()}</span>
			</div>
		</div>
		
		<div class="progress-bar">
			<div 
				class="progress-fill"
				class:warning={isNearLimit}
				class:error={isAtLimit}
				style="width: {percentage}%"
				role="progressbar"
				aria-valuenow={used}
				aria-valuemin={0}
				aria-valuemax={limit}
				aria-label="Usage: {used} of {limit} words"
			></div>
		</div>
		
		{#if !compact}
			<div class="usage-footer">
				{#if isAtLimit}
					<span class="status error">Limit reached</span>
				{:else if isNearLimit}
					<span class="status warning">{remaining.toLocaleString()} words remaining</span>
				{:else}
					<span class="status">{remaining.toLocaleString()} words remaining</span>
				{/if}
			</div>
		{/if}
	{/if}
</div>

<style>
	.usage-meter {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-4);
		background: var(--glass-bg);
		backdrop-filter: var(--glass-blur);
		-webkit-backdrop-filter: var(--glass-blur);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-xl);
	}
	
	.usage-meter.compact {
		padding: var(--space-3);
		gap: var(--space-1);
	}
	
	.usage-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
	}
	
	.label-text {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
	
	.usage-numbers {
		display: flex;
		align-items: baseline;
		gap: var(--space-1);
		font-size: var(--font-size-sm);
	}
	
	.used {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
	}
	
	.used.warning {
		color: var(--color-warning);
	}
	
	.used.error {
		color: var(--color-error);
	}
	
	.separator,
	.limit {
		color: var(--color-text-tertiary);
	}
	
	.progress-bar {
		width: 100%;
		height: 6px;
		background: rgba(0, 0, 0, 0.06);
		border-radius: var(--radius-full);
		overflow: hidden;
	}
	
	.compact .progress-bar {
		height: 4px;
	}
	
	.progress-fill {
		height: 100%;
		background: var(--color-accent);
		border-radius: var(--radius-full);
		transition: width 0.6s cubic-bezier(0.34, 1.56, 0.64, 1), background-color var(--transition-fast);
		box-shadow: 0 1px 3px rgba(0, 113, 227, 0.3);
	}
	
	.progress-fill.warning {
		background: var(--color-warning);
	}
	
	.progress-fill.error {
		background: var(--color-error);
	}
	
	.usage-footer {
		display: flex;
		justify-content: flex-end;
	}
	
	.status {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	.status.warning {
		color: var(--color-warning);
	}
	
	.status.error {
		color: var(--color-error);
	}
	
	/* Loading skeleton */
	.loading-skeleton {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	
	.skeleton-text {
		height: 16px;
		width: 60%;
		background: linear-gradient(
			90deg,
			rgba(0, 0, 0, 0.06) 25%,
			rgba(0, 0, 0, 0.1) 50%,
			rgba(0, 0, 0, 0.06) 75%
		);
		background-size: 200% 100%;
		border-radius: var(--radius-sm);
		animation: shimmer 1.5s infinite;
	}
	
	.skeleton-bar {
		height: 6px;
		width: 100%;
		background: linear-gradient(
			90deg,
			rgba(0, 0, 0, 0.06) 25%,
			rgba(0, 0, 0, 0.1) 50%,
			rgba(0, 0, 0, 0.06) 75%
		);
		background-size: 200% 100%;
		border-radius: var(--radius-full);
		animation: shimmer 1.5s infinite;
	}
	
	@keyframes shimmer {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}
</style>
