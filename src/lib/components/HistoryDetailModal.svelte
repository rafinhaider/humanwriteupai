<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { DetectorGauge, LoadingState } from './index';
	
	import { onMount, onDestroy } from 'svelte';
	
	export let isOpen = false;
	export let type: 'rewrite' | 'detection' | null = null;
	export let itemId: string | null = null;
	
	const dispatch = createEventDispatcher();
	
	let loading = false;
	let error: string | null = null;
	let details: any = null;
	
	// Store original overflow value
	let originalOverflow = '';
	
	// Freeze body scroll when modal is open
	function lockBodyScroll() {
		if (typeof document !== 'undefined') {
			originalOverflow = document.body.style.overflow;
			document.body.style.overflow = 'hidden';
			// Also prevent scrolling on html element for better browser compatibility
			document.documentElement.style.overflow = 'hidden';
		}
	}
	
	function unlockBodyScroll() {
		if (typeof document !== 'undefined') {
			document.body.style.overflow = originalOverflow || '';
			document.documentElement.style.overflow = '';
		}
	}
	
	// React to isOpen changes
	$: if (isOpen) {
		lockBodyScroll();
	} else {
		unlockBodyScroll();
	}
	
	// Cleanup on component destroy
	onDestroy(() => {
		unlockBodyScroll();
	});
	
	// Fetch details when modal opens
	$: if (isOpen && itemId && type) {
		fetchDetails();
	}
	
	async function fetchDetails() {
		if (!itemId || !type) return;
		
		loading = true;
		error = null;
		
		try {
			const res = await fetch(`/api/history/${type}/${itemId}`);
			if (!res.ok) {
				throw new Error('Failed to load details');
			}
			details = await res.json();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load details';
		} finally {
			loading = false;
		}
	}
	
	function close() {
		isOpen = false;
		dispatch('close');
		// Reset state after animation
		setTimeout(() => {
			details = null;
			error = null;
		}, 300);
	}
	
	function formatDateTime(dateStr: string): string {
		return new Date(dateStr).toLocaleString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			hour: 'numeric',
			minute: '2-digit',
			second: '2-digit'
		});
	}
	
	function copyToClipboard(text: string) {
		navigator.clipboard.writeText(text);
	}
</script>

{#if isOpen}
	<div class="modal-overlay" on:click={close} on:keydown={(e) => e.key === 'Escape' && close()}>
		<div class="modal-content" on:click|stopPropagation>
			<div class="modal-header">
				<h2 id="modal-title">{type === 'rewrite' ? 'Rewrite Details' : 'Detection Details'}</h2>
				<button class="close-btn" on:click={close} aria-label="Close">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<line x1="18" y1="6" x2="6" y2="18"></line>
						<line x1="6" y1="6" x2="18" y2="18"></line>
					</svg>
				</button>
			</div>
			
			<div class="modal-body">
				{#if loading}
					<div class="loading-container">
						<LoadingState variant="skeleton" lines={6} />
					</div>
				{:else if error}
					<div class="error-container">
						<p class="error-text">{error}</p>
						<button class="btn btn-secondary" on:click={fetchDetails}>Retry</button>
					</div>
				{:else if details}
					{#if type === 'rewrite'}
						<!-- Rewrite Details -->
						<div class="detail-section">
							<div class="detail-header">
								<span class="detail-label">Date & Time</span>
								<span class="detail-value">{formatDateTime(details.createdAt)}</span>
							</div>
						</div>
						
						<div class="detail-section">
							<div class="detail-header">
								<span class="detail-label">Mode</span>
								<span class="detail-value badge">{details.mode}</span>
							</div>
						</div>
						
						<div class="detail-section">
							<div class="detail-header">
								<span class="detail-label">Word Count</span>
								<span class="detail-value">{details.wordCount.toLocaleString()} words</span>
							</div>
						</div>
						
						<div class="text-section">
							<div class="text-header">
								<h3>Original Text</h3>
								<button class="btn-icon" on:click={() => copyToClipboard(details.inputText)} title="Copy">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
										<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
									</svg>
								</button>
							</div>
							<div class="text-content">{details.inputText}</div>
						</div>
						
						<div class="text-section">
							<div class="text-header">
								<h3>Rewritten Text</h3>
								<button class="btn-icon" on:click={() => copyToClipboard(details.outputText)} title="Copy">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
										<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
									</svg>
								</button>
							</div>
							<div class="text-content rewritten">{details.outputText}</div>
						</div>
					{:else if type === 'detection'}
						<!-- Detection Details -->
						<div class="detail-section">
							<div class="detail-header">
								<span class="detail-label">Date & Time</span>
								<span class="detail-value">{formatDateTime(details.createdAt)}</span>
							</div>
						</div>
						
						<div class="detail-section">
							<div class="detail-header">
								<span class="detail-label">AI Detection Score</span>
								<div class="score-display">
									<DetectorGauge percentage={details.percentage} />
									<span class="score-text">{details.percentage}%</span>
								</div>
							</div>
						</div>
						
						<div class="text-section">
							<div class="text-header">
								<h3>Analyzed Text</h3>
								<button class="btn-icon" on:click={() => copyToClipboard(details.inputText)} title="Copy">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
										<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
									</svg>
								</button>
							</div>
							<div class="text-content">{details.inputText}</div>
						</div>
					{/if}
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.4);
		backdrop-filter: blur(8px);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: var(--space-4);
		animation: fadeIn var(--transition-base);
	}
	
	.modal-content {
		background: var(--glass-bg);
		backdrop-filter: var(--glass-blur);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-2xl);
		box-shadow: var(--glass-shadow);
		max-width: 900px;
		width: 100%;
		max-height: 90vh;
		display: flex;
		flex-direction: column;
		animation: slideUp var(--transition-base);
		overflow: hidden;
	}
	
	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-6);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.modal-header h2 {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		margin: 0;
		color: var(--color-text-primary);
	}
	
	.close-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		border-radius: var(--radius-lg);
		background: transparent;
		border: none;
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.close-btn:hover {
		background: rgba(0, 0, 0, 0.04);
		color: var(--color-text-primary);
	}
	
	.modal-body {
		flex: 1;
		overflow-y: auto;
		padding: var(--space-6);
	}
	
	.loading-container,
	.error-container {
		padding: var(--space-8);
		text-align: center;
	}
	
	.error-text {
		color: var(--color-error);
		margin-bottom: var(--space-4);
	}
	
	.detail-section {
		margin-bottom: var(--space-6);
		padding-bottom: var(--space-6);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.detail-section:last-of-type {
		border-bottom: none;
		margin-bottom: var(--space-8);
	}
	
	.detail-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		flex-wrap: wrap;
		min-width: 0;
		max-width: 100%;
	}
	
	.detail-header > * {
		min-width: 0;
		flex-shrink: 1;
	}
	
	.detail-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
	}
	
	.detail-value {
		font-size: var(--font-size-base);
		color: var(--color-text-primary);
		word-wrap: break-word;
		overflow-wrap: break-word;
		text-align: right;
		flex-shrink: 0;
	}
	
	.badge {
		display: inline-block;
		padding: var(--space-1) var(--space-3);
		background: var(--color-accent-light);
		color: var(--color-accent);
		border-radius: var(--radius-full);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		text-transform: capitalize;
	}
	
	.score-display {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-wrap: wrap;
		min-width: 0;
		max-width: 100%;
	}
	
	.score-text {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		white-space: nowrap;
		flex-shrink: 0;
		word-wrap: break-word;
		overflow-wrap: break-word;
	}
	
	.text-section {
		margin-bottom: var(--space-8);
	}
	
	.text-section:last-child {
		margin-bottom: 0;
	}
	
	.text-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-3);
	}
	
	.text-header h3 {
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-semibold);
		margin: 0;
		color: var(--color-text-primary);
	}
	
	.btn-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border-radius: var(--radius-md);
		background: transparent;
		border: 1px solid rgba(0, 0, 0, 0.08);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.btn-icon:hover {
		background: rgba(0, 0, 0, 0.04);
		color: var(--color-text-primary);
		border-color: rgba(0, 0, 0, 0.12);
	}
	
	.text-content {
		background: var(--color-bg-secondary);
		border: 1px solid rgba(0, 0, 0, 0.08);
		border-radius: var(--radius-lg);
		padding: var(--space-4);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-primary);
		white-space: pre-wrap;
		word-wrap: break-word;
		max-height: 400px;
		overflow-y: auto;
	}
	
	.text-content.rewritten {
		background: linear-gradient(135deg, rgba(0, 113, 227, 0.03) 0%, rgba(0, 199, 190, 0.03) 100%);
		border-color: rgba(0, 113, 227, 0.15);
	}
	
	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	
	@keyframes slideUp {
		from {
			opacity: 0;
			transform: translateY(20px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	
	@media (max-width: 768px) {
		.modal-content {
			max-height: 95vh;
			max-width: calc(100vw - var(--space-4));
		}
		
		.modal-header,
		.modal-body {
			padding: var(--space-4);
		}
		
		.text-content {
			max-height: 300px;
		}
		
		.detail-header {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}
		
		.detail-value {
			text-align: left;
		}
		
		.score-display {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}
	}
	
	@media (max-width: 480px) {
		.modal-content {
			max-width: calc(100vw - var(--space-2));
			border-radius: var(--radius-xl);
		}
		
		.modal-header h2 {
			font-size: var(--font-size-lg);
		}
		
		.score-text {
			font-size: var(--font-size-base);
		}
	}
</style>
