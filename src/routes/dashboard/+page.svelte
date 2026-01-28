<script lang="ts">
	import type { PageData } from './$types';
	import { UsageMeter, LoadingState, HistoryDetailModal } from '$lib/components';
	import { onMount } from 'svelte';
	
	export let data: PageData;
	
	// User data from server (used for personalization)
	const user = data.user;
	
	// Billing data from server
	const billing = data.billing;
	const currentPlan = billing.currentPlan;
	const planName = currentPlan?.name ?? 'Free';
	const planLimit = currentPlan?.monthlyWordLimit ?? 500;
	const planPrice = currentPlan?.price ?? 0;
	const isPaidPlan = currentPlan?.isPaid ?? false;
	
	// Usage state - all limits are now monthly
	let usageLoading = true;
	let usage = { 
		monthly: { used: 0, limit: planLimit }
	};
	
	// History data from server
	let historyLoading = false;  // Data comes from server, no client-side loading needed
	let rewriteHistory = data.rewriteHistory;
	let detectionHistory = data.detectionHistory;
	
	// Modal state
	let modalOpen = false;
	let modalType: 'rewrite' | 'detection' | null = null;
	let modalItemId: string | null = null;
	
	function openHistoryModal(type: 'rewrite' | 'detection', id: string) {
		modalType = type;
		modalItemId = id;
		modalOpen = true;
	}
	
	function closeHistoryModal() {
		modalOpen = false;
	}
	
	onMount(async () => {
		// Fetch monthly usage
		try {
			const res = await fetch('/api/usage');
			if (res.ok) {
				const data = await res.json();
				if (data.used !== undefined && data.limit !== undefined) {
					usage.monthly = {
						used: data.used,
						limit: data.limit
					};
				}
			}
		} catch {
			// Silently fail - use placeholder values
		} finally {
			usageLoading = false;
		}
	});
	
	function formatDate(dateStr: string): string {
		return new Date(dateStr).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			hour: 'numeric',
			minute: '2-digit'
		});
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	<title>Dashboard | HumanWriteup</title>
</svelte:head>

<div class="dashboard-page">
	<!-- Page Header -->
	<section class="page-header">
		<div class="container">
			<div class="header-content">
				<div class="header-text">
					<h1>Dashboard</h1>
					<p class="page-description">Monitor your usage and manage your content.</p>
				</div>
				<div class="header-actions">
					<a href="/ai-rewriter" class="btn btn-primary">New Rewrite</a>
					<a href="/ai-detector" class="btn btn-secondary">Check Text</a>
				</div>
			</div>
		</div>
	</section>
	
	<!-- Usage Summary Section -->
	<section class="usage-summary-section">
		<div class="container">
			<div class="section-header-row">
				<h2>Usage Overview</h2>
				<a href="/billing" class="link-subtle">Manage plan</a>
			</div>
			
			<div class="usage-cards">
				<div class="usage-card glass-card-static glass-card-green usage-card-wide">
					<div class="usage-card-header">
						<div class="usage-icon monthly">
							<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
								<line x1="16" y1="2" x2="16" y2="6"></line>
								<line x1="8" y1="2" x2="8" y2="6"></line>
								<line x1="3" y1="10" x2="21" y2="10"></line>
							</svg>
						</div>
						<span class="usage-card-label">Monthly Usage</span>
					</div>
					<UsageMeter 
						used={usage.monthly.used} 
						limit={usage.monthly.limit} 
						loading={usageLoading}
					/>
				</div>
			</div>
		</div>
	</section>
	
	<!-- Quick Stats Section -->
	<section class="stats-section">
		<div class="container">
			<div class="stats-grid">
				<div class="stat-card glass-card-static glass-card-blue">
					<div class="stat-icon rewrite">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
							<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
						</svg>
					</div>
					<div class="stat-content">
						<span class="stat-value">{usage.monthly.used.toLocaleString()}</span>
						<span class="stat-label">Words Used This Month</span>
					</div>
				</div>
				
				<div class="stat-card glass-card-static glass-card-purple">
					<div class="stat-icon detect">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
							<circle cx="12" cy="12" r="3"></circle>
						</svg>
					</div>
					<div class="stat-content">
						<span class="stat-value">{data.detectionsTodayCount}</span>
						<span class="stat-label">Detections Today</span>
					</div>
				</div>
				
				<div class="stat-card glass-card-static glass-card-green">
					<div class="stat-icon plan">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
							<line x1="7" y1="7" x2="7.01" y2="7"></line>
						</svg>
					</div>
					<div class="stat-content">
						<span class="stat-value">{planName}</span>
						<span class="stat-label">Current Plan</span>
					</div>
				</div>
			</div>
		</div>
	</section>
	
	<!-- History Section -->
	<section class="history-section">
		<div class="container">
			<div class="history-grid">
				<!-- Rewrite History -->
				<div class="history-panel glass-card-static glass-card-blue">
					<div class="history-header">
						<h3>Recent Rewrites</h3>
						<span class="history-badge">{rewriteHistory.length}</span>
					</div>
					
					{#if historyLoading}
						<div class="history-loading">
							<LoadingState variant="skeleton" lines={4} />
						</div>
					{:else if rewriteHistory.length === 0}
						<div class="history-empty">
							<div class="empty-icon">
								<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
									<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
									<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
								</svg>
							</div>
							<p class="empty-text">No rewrites yet</p>
							<a href="/ai-rewriter" class="btn btn-sm btn-ghost">Start rewriting</a>
						</div>
					{:else}
						<ul class="history-list">
							{#each rewriteHistory as item}
								<li class="history-item">
									<button class="history-item-button" on:click={() => openHistoryModal('rewrite', item.id)}>
										<div class="item-content">
											<p class="item-preview">{item.preview}</p>
											<span class="item-meta">{item.wordCount} words • {formatDate(item.createdAt)}</span>
										</div>
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
				
				<!-- Detection History -->
				<div class="history-panel glass-card-static glass-card-purple">
					<div class="history-header">
						<h3>Recent Detections</h3>
						<span class="history-badge">{detectionHistory.length}</span>
					</div>
					
					{#if historyLoading}
						<div class="history-loading">
							<LoadingState variant="skeleton" lines={4} />
						</div>
					{:else if detectionHistory.length === 0}
						<div class="history-empty">
							<div class="empty-icon">
								<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
									<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
									<circle cx="12" cy="12" r="3"></circle>
								</svg>
							</div>
							<p class="empty-text">No detections yet</p>
							<a href="/ai-detector" class="btn btn-sm btn-ghost">Check some text</a>
						</div>
					{:else}
						<ul class="history-list">
							{#each detectionHistory as item}
								<li class="history-item">
									<button class="history-item-button" on:click={() => openHistoryModal('detection', item.id)}>
										<div class="item-content">
											<p class="item-preview">{item.preview}</p>
											<span class="item-meta">{item.score}% AI • {formatDate(item.createdAt)}</span>
										</div>
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
		</div>
	</section>
	
	<!-- Subscription Status -->
	<section class="subscription-section">
		<div class="container container-narrow">
			<div class="subscription-card glass-card-static glass-card-green">
				<div class="subscription-header">
					<div class="subscription-info">
						<h3>{planName} Plan</h3>
						<p class="subscription-description">{planLimit.toLocaleString()} words per month{isPaidPlan ? ` • $${planPrice}/mo` : ''}</p>
					</div>
					<div class="subscription-status">
						<span class="status-badge active">Active</span>
					</div>
				</div>
				
				<div class="subscription-features">
					<div class="feature">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<polyline points="20 6 9 17 4 12"></polyline>
						</svg>
						<span>{planLimit.toLocaleString()} words per month</span>
					</div>
					<div class="feature">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<polyline points="20 6 9 17 4 12"></polyline>
						</svg>
						<span>AI text rewriting</span>
					</div>
					<div class="feature">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<polyline points="20 6 9 17 4 12"></polyline>
						</svg>
						<span>AI detection (informational)</span>
					</div>
				</div>
				
				{#if !isPaidPlan}
				<div class="subscription-cta">
					<a href="/pricing" class="btn btn-primary">Upgrade to Pro</a>
					<p class="cta-note">Get 50,000 words per month for $19/mo</p>
				</div>
				{:else}
				<div class="subscription-cta">
					<a href="/billing" class="btn btn-secondary">Manage Subscription</a>
				</div>
				{/if}
			</div>
		</div>
	</section>
</div>

<!-- History Detail Modal -->
<HistoryDetailModal 
	bind:isOpen={modalOpen}
	type={modalType}
	itemId={modalItemId}
	on:close={closeHistoryModal}
/>

<style>
	.dashboard-page {
		min-height: calc(100vh - 52px - 300px);
		padding-bottom: var(--space-16);
	}
	
	/* Page Header */
	.page-header {
		padding: var(--space-12) 0 var(--space-8);
		background: var(--gradient-hero);
	}
	
	.header-content {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-6);
	}
	
	.header-text h1 {
		font-size: var(--font-size-4xl);
		font-weight: var(--font-weight-bold);
		margin-bottom: var(--space-2);
	}
	
	.page-description {
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	.header-actions {
		display: flex;
		gap: var(--space-3);
	}
	
	/* Section headers */
	.section-header-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-6);
	}
	
	.section-header-row h2 {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		margin: 0;
	}
	
	.link-subtle {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		transition: color var(--transition-fast);
	}
	
	.link-subtle:hover {
		color: var(--color-accent);
	}
	
	/* Usage Summary */
	.usage-summary-section {
		padding: var(--space-8) 0;
	}
	
	.usage-cards {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--space-6);
	}
	
	.usage-card {
		padding: var(--space-6);
	}
	
	.usage-card-header {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
	}
	
	.usage-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		border-radius: var(--radius-lg);
	}
	
	.usage-icon.monthly {
		background: linear-gradient(135deg, rgba(48, 209, 88, 0.15) 0%, rgba(48, 209, 88, 0.05) 100%);
		color: var(--color-success);
	}
	
	.usage-card-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
	}
	
	/* Stats Section */
	.stats-section {
		padding-bottom: var(--space-8);
	}
	
	.stats-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-4);
	}
	
	.stat-card {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		padding: var(--space-5);
	}
	
	.stat-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 48px;
		height: 48px;
		border-radius: var(--radius-xl);
	}
	
	.stat-icon.rewrite {
		background: linear-gradient(135deg, rgba(0, 113, 227, 0.12) 0%, rgba(0, 113, 227, 0.04) 100%);
		color: var(--color-accent);
	}
	
	.stat-icon.detect {
		background: linear-gradient(135deg, rgba(175, 82, 222, 0.12) 0%, rgba(175, 82, 222, 0.04) 100%);
		color: #af52de;
	}
	
	.stat-icon.plan {
		background: linear-gradient(135deg, rgba(48, 209, 88, 0.12) 0%, rgba(48, 209, 88, 0.04) 100%);
		color: var(--color-success);
	}
	
	.stat-content {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	
	.stat-value {
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
	}
	
	.stat-label {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	/* History Section */
	.history-section {
		padding: var(--space-8) 0;
		background: var(--color-bg-secondary);
	}
	
	.history-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--space-6);
		width: 100%;
		max-width: 100%;
		box-sizing: border-box;
	}
	
	.history-panel {
		padding: var(--space-6);
		min-height: 300px;
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 100%;
		box-sizing: border-box;
		overflow: hidden;
	}
	
	.history-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-4);
		padding-bottom: var(--space-4);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.history-header h3 {
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-semibold);
		margin: 0;
	}
	
	.history-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 24px;
		height: 24px;
		padding: 0 var(--space-2);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-tertiary);
		background: rgba(0, 0, 0, 0.04);
		border-radius: var(--radius-full);
	}
	
	.history-loading {
		flex: 1;
	}
	
	.history-empty {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		gap: var(--space-4);
		padding: var(--space-8);
		min-height: 200px;
		background: linear-gradient(135deg, rgba(0, 0, 0, 0.01) 0%, rgba(0, 0, 0, 0.03) 100%);
		border-radius: var(--radius-xl);
		border: 1px dashed rgba(0, 0, 0, 0.08);
		margin: var(--space-2);
	}
	
	.empty-icon {
		color: var(--color-text-tertiary);
		opacity: 0.4;
		transition: opacity var(--transition-base);
	}
	
	.history-empty:hover .empty-icon {
		opacity: 0.6;
	}
	
	.empty-text {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	.history-list {
		list-style: none;
		flex: 1;
		width: 100%;
		max-width: 100%;
		overflow: hidden;
	}
	
	.history-item {
		padding: 0;
		border-bottom: 1px solid rgba(0, 0, 0, 0.04);
	}
	
	.history-item:last-child {
		border-bottom: none;
	}
	
	.history-item-button {
		width: 100%;
		text-align: left;
		background: transparent;
		border: none;
		cursor: pointer;
		border-radius: var(--radius-md);
		padding: var(--space-3);
		margin: 0;
		transition: background-color var(--transition-fast);
		box-sizing: border-box;
		min-width: 0;
	}
	
	.history-item-button:hover {
		background: rgba(0, 0, 0, 0.02);
	}
	
	.history-item-button:focus {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}
	
	.item-content {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		min-width: 0;
		width: 100%;
	}
	
	.item-preview {
		font-size: var(--font-size-sm);
		color: var(--color-text-primary);
		margin: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 100%;
		word-wrap: break-word;
		overflow-wrap: break-word;
	}
	
	.item-meta {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 100%;
		word-wrap: break-word;
		overflow-wrap: break-word;
	}
	
	/* Subscription Section */
	.subscription-section {
		padding: var(--space-8) 0;
	}
	
	.subscription-card {
		padding: var(--space-8);
	}
	
	.subscription-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
		padding-bottom: var(--space-6);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.subscription-info h3 {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-1);
	}
	
	.subscription-description {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	.status-badge {
		padding: var(--space-1) var(--space-3);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		border-radius: var(--radius-full);
	}
	
	.status-badge.active {
		background: rgba(48, 209, 88, 0.12);
		color: var(--color-success);
	}
	
	.subscription-features {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
	}
	
	.feature {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
	
	.feature svg {
		color: var(--color-success);
	}
	
	.subscription-cta {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		padding-top: var(--space-6);
		border-top: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.cta-note {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	/* Responsive */
	@media (max-width: 1024px) {
		.usage-cards,
		.history-grid {
			grid-template-columns: 1fr;
		}
		
		.stats-grid {
			grid-template-columns: 1fr;
			gap: var(--space-3);
		}
	}
	
	@media (max-width: 768px) {
		.page-header {
			padding: var(--space-8) 0 var(--space-6);
		}
		
		.header-content {
			flex-direction: column;
		}
		
		.header-text h1 {
			font-size: var(--font-size-3xl);
		}
		
		.header-actions {
			width: 100%;
		}
		
		.header-actions .btn {
			flex: 1;
			justify-content: center;
		}
		
		.history-grid {
			grid-template-columns: 1fr;
			gap: var(--space-4);
		}
		
		.history-panel {
			min-height: 250px;
		}
		
		.subscription-card {
			padding: var(--space-6);
		}
		
		.subscription-header {
			flex-direction: column;
			gap: var(--space-3);
		}
		
		.subscription-cta {
			flex-direction: column;
			align-items: stretch;
		}
		
		.cta-note {
			text-align: center;
		}
	}
	
	@media (max-width: 480px) {
		.history-panel {
			padding: var(--space-4);
		}
		
		.item-preview,
		.item-meta {
			font-size: var(--font-size-xs);
		}
	}
</style>
