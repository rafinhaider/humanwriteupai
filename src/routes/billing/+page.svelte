<script lang="ts">
	import type { PageData } from './$types';
	import { LoadingState } from '$lib/components';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	
	export let data: PageData;
	
	// Local state
	let upgradeLoading = false;
	let portalLoading = false;
	let historyLoading = true;
	let reconcileLoading = false;
	let showSuccessMessage = data.isCheckoutSuccess;
	let syncError: string | null = null;
	let billingHistory: Array<{
		id: string;
		date: string;
		description: string;
		amount: number;
		status: 'paid' | 'pending' | 'failed';
	}> = [];
	
	// Payment method (fetched from Stripe portal)
	interface PaymentMethodInfo {
		brand: string;
		last4: string;
		expMonth: number;
		expYear: number;
	}
	let paymentMethod = null as PaymentMethodInfo | null;
	
	// Derive display values from server data
	$: currentPlan = data.currentPlan;
	$: subscription = data.subscription;
	$: isActive = data.isActive;
	$: isTrialing = data.isTrialing;
	$: isPastDue = data.isPastDue;
	$: isCanceled = data.isCanceled;
	$: portalAvailable = data.portalAvailable;
	
	// Check if user has a paid plan
	$: isPaidPlan = currentPlan?.isPaid ?? false;
	
	// Get display status
	$: displayStatus = getDisplayStatus();
	
	function getDisplayStatus(): 'active' | 'trialing' | 'past_due' | 'cancelled' | 'free' {
		if (isCanceled && subscription?.cancelAtPeriodEnd) return 'cancelled';
		if (isPastDue) return 'past_due';
		if (isTrialing) return 'trialing';
		if (isActive) return 'active';
		if (!isPaidPlan) return 'free';
		return 'cancelled';
	}
	
	// Build plans list from server data
	$: plans = data.allPlans.map(plan => ({
		id: plan.id,
		name: plan.name,
		price: plan.price,
		priceLabel: plan.price === 0 ? 'Free' : `$${(plan.price / 100).toFixed(0)}`,
		period: plan.price === 0 ? 'forever' : '/month',
		wordLimit: plan.monthlyWordLimit,
		limitPeriod: 'month' as const,
		features: plan.isPaid 
			? [`${plan.monthlyWordLimit.toLocaleString()} words per month`, 'AI text rewriting', 'AI detection', 'Priority support']
			: [`${plan.monthlyWordLimit.toLocaleString()} words per month`, 'AI text rewriting', 'AI detection'],
		current: currentPlan?.id === plan.id,
		highlighted: plan.isPaid,
		stripePriceId: plan.stripePriceId
	}));
	
	onMount(async () => {
		// If returning from checkout success, trigger reconcile to ensure DB is synced
		if (data.isCheckoutSuccess) {
			await handleReconcile();
		}
		
		// Set billing history loading to false after a delay
		setTimeout(() => {
			historyLoading = false;
		}, 500);
		
		// Auto-hide success message after 5 seconds
		if (showSuccessMessage) {
			setTimeout(() => {
				showSuccessMessage = false;
				// Clean up URL
				const url = new URL(window.location.href);
				url.searchParams.delete('success');
				history.replaceState({}, '', url.toString());
			}, 5000);
		}
	});
	
	async function handleReconcile() {
		reconcileLoading = true;
		syncError = null;
		
		try {
			const response = await fetch('/api/stripe/reconcile', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' }
			});
			
			const result = await response.json();
			
			if (!response.ok || result.error) {
				syncError = result.message || 'Failed to sync subscription';
			} else if (result.updated) {
				// Reload the page to get fresh data
				window.location.reload();
			}
		} catch (error) {
			syncError = 'Network error while syncing. Please refresh the page.';
		} finally {
			reconcileLoading = false;
		}
	}
	
	function formatDate(dateStr: string): string {
		return new Date(dateStr).toLocaleDateString('en-US', {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
	}
	
	function formatCurrency(amountInCents: number): string {
		const amount = amountInCents / 100;
		return `$${amount.toLocaleString('en-US', { minimumFractionDigits: amount % 1 === 0 ? 0 : 2 })}`;
	}
	
	async function handleUpgrade(priceId?: string | null) {
		if (upgradeLoading) return;
		upgradeLoading = true;
		
		try {
			const body: { priceId?: string; interval?: string } = {};
			if (priceId) {
				body.priceId = priceId;
			} else {
				body.interval = 'monthly';
			}
			
			const response = await fetch('/api/stripe/checkout', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});
			
			const result = await response.json();
			
			if (result.url) {
				window.location.href = result.url;
			} else if (result.error) {
				alert(result.error);
			}
		} catch (error) {
			alert('Failed to start checkout. Please try again.');
		} finally {
			upgradeLoading = false;
		}
	}
	
	async function handleManageSubscription() {
		if (portalLoading) return;
		portalLoading = true;
		
		try {
			const response = await fetch('/api/stripe/portal', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' }
			});
			
			const result = await response.json();
			
			if (result.url) {
				window.location.href = result.url;
			} else if (result.error) {
				alert(result.message || result.error);
			}
		} catch (error) {
			alert('Failed to open billing portal. Please try again.');
		} finally {
			portalLoading = false;
		}
	}
	
	function handleUpdatePaymentMethod() {
		handleManageSubscription();
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	<title>Billing | HumanWriteup</title>
</svelte:head>

<div class="billing-page">
	<!-- Success/Error Messages -->
	{#if showSuccessMessage}
		<div class="toast-container">
			<div class="toast success">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="20 6 9 17 4 12"></polyline>
				</svg>
				<span>Subscription activated successfully!</span>
			</div>
		</div>
	{/if}
	
	{#if syncError}
		<div class="toast-container">
			<div class="toast error">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="12" cy="12" r="10"></circle>
					<line x1="15" y1="9" x2="9" y2="15"></line>
					<line x1="9" y1="9" x2="15" y2="15"></line>
				</svg>
				<span>{syncError}</span>
			</div>
		</div>
	{/if}
	
	<!-- Syncing Overlay -->
	{#if reconcileLoading}
		<div class="sync-overlay">
			<div class="sync-content">
				<div class="sync-spinner"></div>
				<p>Syncing subscription...</p>
			</div>
		</div>
	{/if}

	<!-- Page Header -->
	<section class="page-header">
		<div class="container">
			<h1>Billing & Subscription</h1>
			<p class="page-description">Manage your subscription, payment methods, and billing history.</p>
		</div>
	</section>
	
	<!-- Main Content -->
	<section class="billing-content">
		<div class="container">
			<div class="billing-grid">
				<!-- Current Subscription -->
				<div class="billing-main">
					<div class="subscription-panel glass-card-static glass-card-green">
						<div class="panel-header">
							<h2>Current Subscription</h2>
							{#if displayStatus === 'active'}
								<span class="status-badge active">Active</span>
							{:else if displayStatus === 'trialing'}
								<span class="status-badge trialing">Trial</span>
							{:else if displayStatus === 'past_due'}
								<span class="status-badge past-due">Past Due</span>
							{:else if displayStatus === 'cancelled'}
								<span class="status-badge cancelled">Cancelling</span>
							{:else}
								<span class="status-badge free">Free</span>
							{/if}
						</div>
						
						<div class="current-plan">
							<div class="plan-info">
								<span class="plan-name">{currentPlan?.name || 'Free'} Plan</span>
								<span class="plan-price">
									{#if !currentPlan || currentPlan.price === 0}
										Free
									{:else}
										{formatCurrency(currentPlan.price)}/month
									{/if}
								</span>
							</div>
							
							<div class="plan-limits">
								<div class="limit-item">
									<span class="limit-value">{(currentPlan?.monthlyWordLimit || 500).toLocaleString()}</span>
									<span class="limit-label">words per month</span>
								</div>
							</div>
							
							{#if subscription?.periodEnd && !isCanceled}
								<div class="billing-info">
									<span class="billing-label">
										{#if isTrialing}Trial ends{:else}Next billing date{/if}
									</span>
									<span class="billing-value">{formatDate(subscription.periodEnd)}</span>
								</div>
							{/if}
							
							{#if subscription?.cancelAtPeriodEnd && subscription?.periodEnd}
								<div class="billing-info cancelled">
									<span class="billing-label">Access until</span>
									<span class="billing-value">{formatDate(subscription.periodEnd)}</span>
								</div>
							{/if}
							
							{#if isPastDue}
								<div class="billing-warning">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
										<line x1="12" y1="9" x2="12" y2="13"></line>
										<line x1="12" y1="17" x2="12.01" y2="17"></line>
									</svg>
									<span>Payment failed. Please update your payment method.</span>
								</div>
							{/if}
						</div>
						
						<div class="panel-actions">
							{#if !isPaidPlan}
								<button class="btn btn-primary" on:click={() => handleUpgrade()} disabled={upgradeLoading}>
									{upgradeLoading ? 'Loading...' : 'Upgrade to Pro'}
								</button>
							{:else if portalAvailable}
								<button class="btn btn-secondary" on:click={handleManageSubscription} disabled={portalLoading}>
									{portalLoading ? 'Loading...' : 'Manage Subscription'}
								</button>
							{/if}
						</div>
					</div>
					
					<!-- Available Plans -->
					<div class="plans-panel">
						<h2>Available Plans</h2>
						<p class="plans-description">Choose the plan that works best for you.</p>
						
						<div class="plans-grid">
							{#each plans as plan}
								{@const cardColor = plan.highlighted ? 'glass-card-blue' : plan.current ? 'glass-card-green' : 'glass-card-static'}
								<div class="plan-card glass-card-static {cardColor}" class:highlighted={plan.highlighted} class:current={plan.current}>
									{#if plan.current}
										<div class="current-badge">Current Plan</div>
									{:else if plan.highlighted}
										<div class="plan-badge">Popular</div>
									{/if}
									
									<div class="plan-header">
										<h3>{plan.name}</h3>
										<div class="plan-pricing">
											<span class="price">{plan.priceLabel}</span>
											<span class="period">{plan.period}</span>
										</div>
									</div>
									
									<div class="plan-limit">
										<span class="limit-value">{plan.wordLimit.toLocaleString()}</span>
										<span class="limit-label">words per {plan.limitPeriod}</span>
									</div>
									
									<ul class="plan-features">
										{#each plan.features as feature}
											<li>
												<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
													<polyline points="20 6 9 17 4 12"></polyline>
												</svg>
												{feature}
											</li>
										{/each}
									</ul>
									
									{#if plan.current}
										<button class="btn btn-secondary" disabled>Current Plan</button>
									{:else if plan.stripePriceId}
										<!-- Paid plan - upgrade via checkout -->
										<button class="btn btn-primary" on:click={() => handleUpgrade(plan.stripePriceId)} disabled={upgradeLoading}>
											{upgradeLoading ? 'Loading...' : 'Upgrade'}
										</button>
									{:else if portalAvailable}
										<!-- Free plan - downgrade via Stripe portal -->
										<button class="btn btn-secondary" on:click={handleManageSubscription} disabled={portalLoading}>
											{portalLoading ? 'Loading...' : 'Manage Plan'}
										</button>
									{:else}
										<!-- Free plan, no portal available -->
										<span class="plan-note">Current plan</span>
									{/if}
								</div>
							{/each}
						</div>
					</div>
				</div>
				
				<!-- Sidebar -->
				<div class="billing-sidebar">
					<!-- Payment Method -->
					<div class="payment-panel glass-card-static glass-card-blue">
						<div class="panel-header">
							<h3>Payment Method</h3>
						</div>
						
						{#if paymentMethod}
							<div class="payment-card">
								<div class="card-icon">
									<svg width="32" height="24" viewBox="0 0 32 24" fill="none">
										<rect width="32" height="24" rx="4" fill="#1A1F71"/>
										<path d="M12 16.5L13.5 7.5H16L14.5 16.5H12Z" fill="white"/>
										<path d="M21.5 7.7C21 7.5 20.2 7.3 19.2 7.3C16.7 7.3 15 8.6 15 10.4C15 11.8 16.2 12.5 17.1 13C18 13.5 18.3 13.8 18.3 14.2C18.3 14.8 17.6 15.1 17 15.1C16.1 15.1 15.6 15 14.8 14.6L14.5 14.5L14.2 16.3C14.8 16.6 15.9 16.8 17 16.8C19.7 16.8 21.4 15.5 21.4 13.6C21.4 12.5 20.7 11.6 19.3 10.9C18.5 10.5 18 10.2 18 9.7C18 9.3 18.4 8.8 19.4 8.8C20.2 8.8 20.8 9 21.2 9.2L21.4 9.3L21.5 7.7Z" fill="white"/>
									</svg>
								</div>
								<div class="card-info">
									<span class="card-brand">{paymentMethod?.brand} ending in {paymentMethod?.last4}</span>
									<span class="card-expiry">Expires {paymentMethod?.expMonth}/{paymentMethod?.expYear}</span>
								</div>
							</div>
							<button class="btn btn-sm btn-ghost" on:click={handleUpdatePaymentMethod}>
								Update payment method
							</button>
						{:else}
							<div class="no-payment">
								<div class="no-payment-icon">
									<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
										<line x1="1" y1="10" x2="23" y2="10"></line>
									</svg>
								</div>
								<p>No payment method on file</p>
								{#if isPaidPlan}
									<button class="btn btn-sm btn-primary" on:click={handleUpdatePaymentMethod}>
										Add payment method
									</button>
								{/if}
							</div>
						{/if}
					</div>
					
					<!-- Quick Links -->
					<div class="links-panel glass-card-static glass-card-purple">
						<h3>Quick Links</h3>
						<ul class="quick-links">
							<li>
								<a href="/dashboard">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<rect x="3" y="3" width="7" height="7"></rect>
										<rect x="14" y="3" width="7" height="7"></rect>
										<rect x="14" y="14" width="7" height="7"></rect>
										<rect x="3" y="14" width="7" height="7"></rect>
									</svg>
									Dashboard
								</a>
							</li>
							<li>
								<a href="/account">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
										<circle cx="12" cy="7" r="4"></circle>
									</svg>
									Account Settings
								</a>
							</li>
							<li>
								<a href="/pricing">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<line x1="12" y1="1" x2="12" y2="23"></line>
										<path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
									</svg>
									View Pricing
								</a>
							</li>
							<li>
								<a href="/faq">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<circle cx="12" cy="12" r="10"></circle>
										<path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
										<line x1="12" y1="17" x2="12.01" y2="17"></line>
									</svg>
									FAQ
								</a>
							</li>
						</ul>
					</div>
				</div>
			</div>
			
			<!-- Billing History -->
			<div class="history-panel glass-card-static glass-card-green">
				<div class="panel-header">
					<h2>Billing History</h2>
				</div>
				
				{#if historyLoading}
					<div class="history-loading">
						<LoadingState variant="skeleton" lines={4} />
					</div>
				{:else if billingHistory.length === 0}
					<div class="history-empty">
						<div class="empty-icon">
							<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
								<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
								<polyline points="14 2 14 8 20 8"></polyline>
								<line x1="16" y1="13" x2="8" y2="13"></line>
								<line x1="16" y1="17" x2="8" y2="17"></line>
								<polyline points="10 9 9 9 8 9"></polyline>
							</svg>
						</div>
						<p class="empty-text">No billing history</p>
						<p class="empty-subtext">Your payment receipts will appear here</p>
					</div>
				{:else}
					<div class="history-table-wrapper">
						<table class="history-table">
							<thead>
								<tr>
									<th>Date</th>
									<th>Description</th>
									<th>Amount</th>
									<th>Status</th>
								</tr>
							</thead>
							<tbody>
								{#each billingHistory as invoice}
									<tr>
										<td>{formatDate(invoice.date)}</td>
										<td>{invoice.description}</td>
										<td>{formatCurrency(invoice.amount)}</td>
										<td>
											<span class="invoice-status {invoice.status}">
												{invoice.status === 'paid' ? 'Paid' : invoice.status === 'pending' ? 'Pending' : 'Failed'}
											</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		</div>
	</section>
</div>

<style>
	.billing-page {
		min-height: calc(100vh - 52px - 300px);
		padding-bottom: var(--space-16);
		position: relative;
	}
	
	/* Toast Messages */
	.toast-container {
		position: fixed;
		top: var(--space-20);
		left: 50%;
		transform: translateX(-50%);
		z-index: 1000;
		animation: slideDown 0.3s ease;
	}
	
	@keyframes slideDown {
		from {
			transform: translateX(-50%) translateY(-20px);
			opacity: 0;
		}
		to {
			transform: translateX(-50%) translateY(0);
			opacity: 1;
		}
	}
	
	.toast {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-6);
		border-radius: var(--radius-lg);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
	}
	
	.toast.success {
		background: var(--color-success);
		color: white;
	}
	
	.toast.error {
		background: var(--color-error);
		color: white;
	}
	
	/* Sync Overlay */
	.sync-overlay {
		position: fixed;
		inset: 0;
		background: rgba(255, 255, 255, 0.9);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 999;
	}
	
	.sync-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-4);
	}
	
	.sync-spinner {
		width: 40px;
		height: 40px;
		border: 3px solid var(--color-bg-tertiary);
		border-top-color: var(--color-accent);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	
	.sync-content p {
		font-size: var(--font-size-base);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	/* Billing Warning */
	.billing-warning {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		margin-top: var(--space-3);
		background: rgba(255, 69, 58, 0.08);
		border-radius: var(--radius-md);
		font-size: var(--font-size-sm);
		color: var(--color-error);
	}
	
	/* Plan Note */
	.plan-note {
		display: block;
		text-align: center;
		padding: var(--space-3);
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	/* Page Header */
	.page-header {
		padding: var(--space-12) 0 var(--space-8);
		text-align: center;
		background: var(--gradient-hero);
	}
	
	.page-header h1 {
		font-size: var(--font-size-4xl);
		font-weight: var(--font-weight-bold);
		margin-bottom: var(--space-3);
	}
	
	.page-description {
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
		max-width: 500px;
		margin: 0 auto;
	}
	
	/* Billing Content */
	.billing-content {
		padding: var(--space-8) 0;
	}
	
	.billing-grid {
		display: grid;
		grid-template-columns: 1fr 320px;
		gap: var(--space-6);
		margin-bottom: var(--space-6);
	}
	
	/* Panel Styles */
	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-5);
	}
	
	.panel-header h2,
	.panel-header h3 {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-semibold);
		margin: 0;
	}
	
	/* Status Badges */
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
	
	.status-badge.trialing {
		background: rgba(0, 113, 227, 0.12);
		color: var(--color-accent);
	}
	
	.status-badge.free {
		background: rgba(142, 142, 147, 0.12);
		color: var(--color-text-tertiary);
	}
	
	.status-badge.cancelled {
		background: rgba(255, 159, 10, 0.12);
		color: var(--color-warning);
	}
	
	.status-badge.past-due {
		background: rgba(255, 69, 58, 0.12);
		color: var(--color-error);
	}
	
	/* Subscription Panel */
	.subscription-panel {
		padding: var(--space-6);
		margin-bottom: var(--space-6);
	}
	
	.current-plan {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-5);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-xl);
		margin-bottom: var(--space-5);
	}
	
	.plan-info {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-4);
	}
	
	.plan-name {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
	}
	
	.plan-price {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-medium);
		color: var(--color-accent);
	}
	
	.plan-limits {
		display: flex;
		gap: var(--space-4);
	}
	
	.limit-item {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
	}
	
	.limit-value {
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
	}
	
	.limit-label {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.billing-info {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-top: var(--space-3);
		border-top: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.billing-info.cancelled {
		color: var(--color-warning);
	}
	
	.billing-label {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.billing-value {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
	}
	
	.panel-actions {
		display: flex;
		gap: var(--space-3);
	}
	
	/* Plans Panel */
	.plans-panel {
		margin-bottom: var(--space-6);
	}
	
	.plans-panel h2 {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-2);
	}
	
	.plans-description {
		font-size: var(--font-size-base);
		color: var(--color-text-secondary);
		margin-bottom: var(--space-6);
	}
	
	.plans-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--space-4);
	}
	
	.plan-card {
		position: relative;
		padding: var(--space-6);
		display: flex;
		flex-direction: column;
	}
	
	.plan-card.highlighted {
		border-color: var(--color-accent);
	}
	
	.plan-card.current {
		background: rgba(0, 113, 227, 0.04);
	}
	
	.plan-badge {
		position: absolute;
		top: var(--space-3);
		right: var(--space-3);
		padding: var(--space-1) var(--space-2);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		background: var(--color-accent);
		color: white;
		border-radius: var(--radius-sm);
	}
	
	.current-badge {
		position: absolute;
		top: var(--space-3);
		right: var(--space-3);
		padding: var(--space-1) var(--space-2);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		background: var(--color-accent-light);
		color: var(--color-accent);
		border-radius: var(--radius-sm);
	}
	
	.plan-header {
		margin-bottom: var(--space-4);
	}
	
	.plan-header h3 {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-2);
	}
	
	.plan-pricing {
		display: flex;
		align-items: baseline;
		gap: var(--space-1);
	}
	
	.price {
		font-size: var(--font-size-3xl);
		font-weight: var(--font-weight-bold);
		color: var(--color-text-primary);
	}
	
	.period {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.plan-limit {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
		padding: var(--space-3);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-md);
		margin-bottom: var(--space-4);
	}
	
	.plan-features {
		list-style: none;
		flex-grow: 1;
		margin-bottom: var(--space-5);
	}
	
	.plan-features li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
	
	.plan-features svg {
		flex-shrink: 0;
		color: var(--color-success);
	}
	
	.plan-card .btn {
		width: 100%;
		justify-content: center;
	}
	
	/* Sidebar */
	.billing-sidebar {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}
	
	/* Payment Panel */
	.payment-panel {
		padding: var(--space-5);
	}
	
	.payment-panel .panel-header {
		margin-bottom: var(--space-4);
	}
	
	.payment-card {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-4);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-lg);
		margin-bottom: var(--space-4);
	}
	
	.card-info {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	
	.card-brand {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
	}
	
	.card-expiry {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	.no-payment {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: var(--space-3);
		padding: var(--space-6);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-lg);
	}
	
	.no-payment-icon {
		color: var(--color-text-tertiary);
	}
	
	.no-payment p {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	/* Quick Links */
	.links-panel {
		padding: var(--space-5);
	}
	
	.links-panel h3 {
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-4);
	}
	
	.quick-links {
		list-style: none;
	}
	
	.quick-links li {
		margin-bottom: var(--space-1);
	}
	
	.quick-links a {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		border-radius: var(--radius-md);
		transition: all var(--transition-fast);
	}
	
	.quick-links a:hover {
		background: var(--color-bg-tertiary);
		color: var(--color-text-primary);
	}
	
	/* History Panel */
	.history-panel {
		padding: var(--space-6);
	}
	
	.history-loading {
		padding: var(--space-4);
	}
	
	.history-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: var(--space-3);
		padding: var(--space-12);
	}
	
	.empty-icon {
		color: var(--color-text-tertiary);
		opacity: 0.5;
	}
	
	.empty-text {
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	.empty-subtext {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	.history-table-wrapper {
		overflow-x: auto;
	}
	
	.history-table {
		width: 100%;
		border-collapse: collapse;
	}
	
	.history-table th,
	.history-table td {
		padding: var(--space-3) var(--space-4);
		text-align: left;
		font-size: var(--font-size-sm);
	}
	
	.history-table th {
		font-weight: var(--font-weight-medium);
		color: var(--color-text-tertiary);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.history-table td {
		color: var(--color-text-secondary);
		border-bottom: 1px solid rgba(0, 0, 0, 0.04);
	}
	
	.history-table tr:last-child td {
		border-bottom: none;
	}
	
	.invoice-status {
		padding: var(--space-1) var(--space-2);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		border-radius: var(--radius-sm);
	}
	
	.invoice-status.paid {
		background: rgba(48, 209, 88, 0.12);
		color: var(--color-success);
	}
	
	.invoice-status.pending {
		background: rgba(255, 159, 10, 0.12);
		color: var(--color-warning);
	}
	
	.invoice-status.failed {
		background: rgba(255, 69, 58, 0.12);
		color: var(--color-error);
	}
	
	/* Responsive */
	@media (max-width: 1024px) {
		.billing-grid {
			grid-template-columns: 1fr;
		}
		
		.billing-sidebar {
			flex-direction: row;
			flex-wrap: wrap;
		}
		
		.billing-sidebar > * {
			flex: 1;
			min-width: 250px;
		}
	}
	
	@media (max-width: 768px) {
		.page-header {
			padding: var(--space-8) 0 var(--space-6);
		}
		
		.page-header h1 {
			font-size: var(--font-size-3xl);
		}
		
		.plans-grid {
			grid-template-columns: 1fr;
		}
		
		.plan-info {
			flex-direction: column;
			gap: var(--space-2);
		}
		
		.billing-sidebar {
			flex-direction: column;
		}
		
		.billing-sidebar > * {
			min-width: 100%;
		}
		
		.subscription-panel,
		.history-panel {
			padding: var(--space-5);
		}
	}
</style>
