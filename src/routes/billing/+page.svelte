<script lang="ts">
	import type { PageData } from './$types';
	import { LoadingState } from '$lib/components';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	
	export let data: PageData;
	
	// Derive subscription info from server data
	$: hasSubscription = !!data.subscription;
	$: isPro = data.subscription?.plan === 'pro' && 
		(data.subscription?.status === 'ACTIVE' || data.subscription?.status === 'TRIALING');
	$: subscriptionStatus = data.subscription?.status || 'none';
	$: cancelAtPeriodEnd = data.subscription?.cancelAtPeriodEnd || false;
	
	// Computed subscription display data
	$: subscription = {
		plan: isPro ? 'Pro' : 'Free' as 'Free' | 'Pro',
		status: mapStatus(subscriptionStatus, cancelAtPeriodEnd),
		wordLimit: isPro ? (data.userPlan?.monthlyWordLimit || 50000) : 500,
		limitPeriod: isPro ? 'month' : 'day' as 'day' | 'month',
		price: isPro ? (data.userPlan?.price || 19) : 0,
		nextBillingDate: data.subscription?.periodEnd || null,
		cancelledAt: cancelAtPeriodEnd ? data.subscription?.periodEnd : null
	};
	
	function mapStatus(status: string, cancelAtPeriodEnd: boolean): 'active' | 'cancelled' | 'past_due' {
		if (cancelAtPeriodEnd) return 'cancelled';
		switch (status) {
			case 'ACTIVE':
			case 'TRIALING':
				return 'active';
			case 'PAST_DUE':
				return 'past_due';
			case 'CANCELLED':
			default:
				return 'cancelled';
		}
	}
	
	// Available plans
	$: plans = [
		{
			id: 'free',
			name: 'Free',
			price: 0,
			priceLabel: '$0',
			period: 'forever',
			wordLimit: 500,
			limitPeriod: 'day',
			features: ['500 words per month', 'AI text rewriting', 'AI detection'],
			current: !isPro
		},
		{
			id: 'pro',
			name: 'Pro',
			price: 19,
			priceLabel: '$19',
			period: '/month',
			wordLimit: 50000,
			limitPeriod: 'month',
			features: ['50,000 words per month', 'AI text rewriting', 'AI detection', 'Priority support'],
			current: isPro,
			highlighted: true
		}
	];
	
	// Loading states
	let upgradeLoading = false;
	let portalLoading = false;
	let historyLoading = true;
	let billingHistory: Array<{
		id: string;
		date: string;
		description: string;
		amount: number;
		status: 'paid' | 'pending' | 'failed';
	}> = [];
	
	onMount(() => {
		// TODO: Fetch billing history from Stripe API
		// For now, just set loading to false
		setTimeout(() => {
			historyLoading = false;
		}, 500);
	});
	
	function formatDate(dateStr: string): string {
		return new Date(dateStr).toLocaleDateString('en-US', {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
	}
	
	function formatCurrency(amount: number): string {
		return new Intl.NumberFormat('en-US', {
			style: 'currency',
			currency: 'USD'
		}).format(amount);
	}
	
	async function handleUpgrade() {
		if (upgradeLoading) return;
		upgradeLoading = true;
		
		try {
			const response = await fetch('/api/stripe/checkout', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ interval: 'monthly' })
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
				alert(result.error);
			}
		} catch (error) {
			alert('Failed to open billing portal. Please try again.');
		} finally {
			portalLoading = false;
		}
	}
	
	function handleUpdatePaymentMethod() {
		// Use the portal for payment method updates
		handleManageSubscription();
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	<title>Billing | HumanWriteup</title>
</svelte:head>

<div class="billing-page">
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
					<div class="subscription-panel glass-card-static">
						<div class="panel-header">
							<h2>Current Subscription</h2>
							{#if subscription.status === 'active'}
								<span class="status-badge active">Active</span>
							{:else if subscription.status === 'cancelled'}
								<span class="status-badge cancelled">Cancelled</span>
							{:else if subscription.status === 'past_due'}
								<span class="status-badge past-due">Past Due</span>
							{/if}
						</div>
						
						<div class="current-plan">
							<div class="plan-info">
								<span class="plan-name">{subscription.plan} Plan</span>
								<span class="plan-price">
									{#if subscription.price === 0}
										Free
									{:else}
										{formatCurrency(subscription.price)}/month
									{/if}
								</span>
							</div>
							
							<div class="plan-limits">
								<div class="limit-item">
									<span class="limit-value">{subscription.wordLimit.toLocaleString()}</span>
									<span class="limit-label">words per {subscription.limitPeriod}</span>
								</div>
							</div>
							
							{#if subscription.nextBillingDate}
								<div class="billing-info">
									<span class="billing-label">Next billing date</span>
									<span class="billing-value">{formatDate(subscription.nextBillingDate)}</span>
								</div>
							{/if}
							
							{#if subscription.cancelledAt}
								<div class="billing-info cancelled">
									<span class="billing-label">Access until</span>
									<span class="billing-value">{formatDate(subscription.cancelledAt)}</span>
								</div>
							{/if}
						</div>
						
						<div class="panel-actions">
							{#if subscription.plan === 'Free'}
								<button class="btn btn-primary" on:click={handleUpgrade} disabled={upgradeLoading}>
									{upgradeLoading ? 'Loading...' : 'Upgrade to Pro'}
								</button>
							{:else}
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
								<div class="plan-card glass-card-static" class:highlighted={plan.highlighted} class:current={plan.current}>
									{#if plan.highlighted}
										<div class="plan-badge">Popular</div>
									{/if}
									
									{#if plan.current}
										<div class="current-badge">Current Plan</div>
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
								{:else if plan.id === 'pro'}
									<button class="btn btn-primary" on:click={handleUpgrade} disabled={upgradeLoading}>
										{upgradeLoading ? 'Loading...' : 'Upgrade'}
									</button>
								{:else}
									<!-- Downgrade handled via Stripe portal -->
									<button class="btn btn-secondary" on:click={handleManageSubscription} disabled={portalLoading || !data.hasStripeCustomer}>
										{portalLoading ? 'Loading...' : 'Manage Plan'}
									</button>
								{/if}
								</div>
							{/each}
						</div>
					</div>
				</div>
				
				<!-- Sidebar -->
				<div class="billing-sidebar">
					<!-- Payment Method -->
					<div class="payment-panel glass-card-static">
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
									<span class="card-brand">{paymentMethod.brand} ending in {paymentMethod.last4}</span>
									<span class="card-expiry">Expires {paymentMethod.expMonth}/{paymentMethod.expYear}</span>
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
								{#if subscription.plan !== 'Free'}
									<button class="btn btn-sm btn-primary" on:click={handleUpdatePaymentMethod}>
										Add payment method
									</button>
								{/if}
							</div>
						{/if}
					</div>
					
					<!-- Quick Links -->
					<div class="links-panel glass-card-static">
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
			<div class="history-panel glass-card-static">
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
