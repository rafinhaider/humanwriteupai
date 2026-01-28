<script lang="ts">
	import type { PageData } from './$types';
	import { goto } from '$app/navigation';
	
	export let data: PageData;
	
	const { seo, plans, stripeEnabled, isLoggedIn, currentPlanStripePriceId } = data;
	
	let checkoutLoading: string | null = null; // Track which plan is loading
	let billingInterval: 'monthly' | 'yearly' = 'monthly'; // Toggle state
	
	// Check if any plan has yearly pricing
	$: hasYearlyPricing = plans.some(plan => plan.yearlyStripePriceId);
	
	// Get the active price ID based on billing interval
	function getActivePriceId(plan: typeof plans[0]): string | undefined {
		if (billingInterval === 'yearly' && plan.yearlyStripePriceId) {
			return plan.yearlyStripePriceId;
		}
		return plan.stripePriceId;
	}
	
	// Check if this is the user's current plan
	function isCurrentPlan(plan: typeof plans[0]): boolean {
		if (!isLoggedIn) return false;
		
		// For free plan: user is on free if they have no stripePriceId
		if (plan.id === 'free' && !currentPlanStripePriceId) {
			return true;
		}
		
		// For paid plans: check if the current interval's priceId matches
		const activePriceId = getActivePriceId(plan);
		return activePriceId === currentPlanStripePriceId;
	}
	
	// Get CTA text based on plan state
	function getCtaText(plan: typeof plans[0]): string {
		if (isCurrentPlan(plan)) {
			return 'Current Plan';
		}
		if (!isLoggedIn && plan.id !== 'free') {
			return 'Sign Up to Subscribe';
		}
		return plan.cta;
	}
	
	async function handleUpgrade(event: Event, priceId?: string, interval: 'monthly' | 'yearly' = 'monthly') {
		event.preventDefault();
		if (checkoutLoading) return;
		
		// If not logged in, redirect to login first
		if (!isLoggedIn) {
			goto('/auth/login?next=/pricing');
			return;
		}
		
		const planId = priceId || interval;
		checkoutLoading = planId;
		
		try {
			const body: { priceId?: string; interval?: string } = {};
			
			if (priceId) {
				body.priceId = priceId;
			} else {
				body.interval = interval;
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
				// If not logged in, redirect to login
				if (response.status === 401) {
					goto('/auth/login?next=/pricing');
				} else if (response.status === 403) {
					goto('/auth/verify?next=/pricing');
				} else {
					alert(result.error);
				}
			}
		} catch (error) {
			alert('Failed to start checkout. Please try again.');
		} finally {
			checkoutLoading = null;
		}
	}
</script>

<svelte:head>
	<title>{seo.title} | HumanWriteup</title>
	<meta name="description" content={seo.description} />
	<link rel="canonical" href={seo.canonical} />
	
	<!-- Open Graph -->
	<meta property="og:title" content="{seo.title} | HumanWriteup" />
	<meta property="og:description" content={seo.description} />
	<meta property="og:url" content={seo.canonical} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="HumanWriteup" />
	
	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="{seo.title} | HumanWriteup" />
	<meta name="twitter:description" content={seo.description} />
	
	<!-- Schema.org SoftwareApplication -->
	{@html `<script type="application/ld+json">${JSON.stringify({
		"@context": "https://schema.org",
		"@type": "SoftwareApplication",
		"name": "HumanWriteup",
		"applicationCategory": "UtilitiesApplication",
		"operatingSystem": "Web",
		"description": "AI text rewriting and detection tool",
		"offers": plans.map(plan => ({
			"@type": "Offer",
			"name": plan.name,
			"price": plan.price === 'Free' ? "0" : plan.price.replace(/[^0-9.]/g, ''),
			"priceCurrency": "USD",
			"description": `${plan.wordLimit.toLocaleString()} words per ${plan.limitPeriod}`
		}))
	})}</script>`}
</svelte:head>

<div class="pricing-page">
	<!-- Hero Section -->
	<section class="pricing-hero">
		<div class="container">
			<h1>Simple, transparent pricing</h1>
			<p class="hero-subtext">Start free. Upgrade when you need more. No hidden fees.</p>
			
			{#if hasYearlyPricing}
				<div class="billing-toggle">
					<button 
						class="toggle-option" 
						class:active={billingInterval === 'monthly'}
						on:click={() => billingInterval = 'monthly'}
					>
						Monthly
					</button>
					<button 
						class="toggle-option" 
						class:active={billingInterval === 'yearly'}
						on:click={() => billingInterval = 'yearly'}
					>
						Yearly
						<span class="save-badge">Save 20%</span>
					</button>
				</div>
			{/if}
		</div>
	</section>
	
	<!-- Plans Section -->
	<section class="plans-section">
		<div class="container">
			{#key billingInterval}
			<div class="plans-grid">
				{#each plans as plan}
					{@const isCurrent = isCurrentPlan(plan)}
					{@const cardColor = plan.highlighted ? 'glass-card-blue' : isCurrent ? 'glass-card-green' : 'glass-card-static'}
					<div class="plan-card glass-card-static {cardColor}" class:highlighted={plan.highlighted} class:current={isCurrent}>
						{#if isCurrent}
							<div class="plan-badge current-badge">Current Plan</div>
						{:else if plan.highlighted}
							<div class="plan-badge">Most Popular</div>
						{/if}
						
						<div class="plan-header">
							<h2 class="plan-name">{plan.name}</h2>
							<p class="plan-description">{plan.description}</p>
						</div>
						
						<div class="plan-pricing">
							<span class="plan-price">{billingInterval === 'yearly' && plan.yearlyPrice ? plan.yearlyPrice : plan.price}</span>
							<span class="plan-price-note">{billingInterval === 'yearly' && plan.yearlyPriceNote ? plan.yearlyPriceNote : plan.priceNote}</span>
						</div>
						
						<div class="plan-limit">
							<span class="limit-value">{plan.wordLimit.toLocaleString()}</span>
							<span class="limit-label">words per {plan.limitPeriod}</span>
						</div>
						
						<ul class="plan-features">
							{#each plan.features as feature}
								<li class="feature-item">
									<svg class="feature-icon check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<polyline points="20 6 9 17 4 12"></polyline>
									</svg>
									{feature}
								</li>
							{/each}
							{#each plan.limitations as limitation}
								<li class="feature-item limitation">
									<svg class="feature-icon minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<line x1="5" y1="12" x2="19" y2="12"></line>
									</svg>
									{limitation}
								</li>
							{/each}
						</ul>
						
						{#if isCurrent}
							<!-- User is on this plan -->
							<button class="btn plan-cta btn-secondary" disabled>
								Current Plan
							</button>
						{:else if (plan.stripePriceId || plan.yearlyStripePriceId) && stripeEnabled}
							<!-- Stripe plan with dynamic price ID -->
							{@const activePriceId = getActivePriceId(plan)}
							<button 
								class="btn plan-cta" 
								class:btn-primary={plan.highlighted}
								class:btn-secondary={!plan.highlighted}
								on:click={(e) => handleUpgrade(e, activePriceId, billingInterval)}
								disabled={checkoutLoading !== null}
							>
								{checkoutLoading === activePriceId ? 'Loading...' : getCtaText(plan)}
							</button>
						{:else if plan.id === 'pro' || plan.id.startsWith('stripe-')}
							<!-- Fallback Pro plan (uses env price IDs) -->
							<button 
								class="btn plan-cta btn-secondary"
								on:click={(e) => handleUpgrade(e, undefined, billingInterval)}
								disabled={checkoutLoading !== null}
							>
								{checkoutLoading === billingInterval ? 'Loading...' : getCtaText(plan)}
							</button>
						{:else if plan.id === 'free' && isLoggedIn}
							<!-- Free plan and user is logged in -->
							<a 
								href="/dashboard" 
								class="btn plan-cta btn-secondary"
							>
								Go to Dashboard
							</a>
						{:else}
							<!-- Free/Guest plans - not logged in -->
							<a 
								href={plan.ctaLink} 
								class="btn plan-cta" 
								class:btn-primary={plan.highlighted}
								class:btn-secondary={!plan.highlighted}
							>
								{plan.cta}
							</a>
						{/if}
					</div>
				{/each}
			</div>
			{/key}
		</div>
	</section>
	
	<!-- FAQ Preview -->
	<section class="pricing-faq section">
		<div class="container container-narrow">
			<h2 class="section-title">Common questions</h2>
			
			<div class="faq-list">
				<div class="faq-item glass-card-static glass-card-blue">
					<h3>What counts as a "word"?</h3>
					<p>A word is any sequence of characters separated by spaces. Numbers and contractions count as single words.</p>
				</div>
				
				<div class="faq-item glass-card-static glass-card-purple">
					<h3>Can I upgrade or downgrade anytime?</h3>
					<p>Yes! You can change your plan at any time. Upgrades take effect immediately, and downgrades apply at the end of your billing cycle.</p>
				</div>
				
				<div class="faq-item glass-card-static glass-card-green">
					<h3>Do unused words roll over?</h3>
					<p>Free account limits reset at the start of each calendar month. Paid plans reset at the start of each billing cycle.</p>
				</div>
			</div>
			
			<div class="faq-more">
				<a href="/faq" class="btn btn-ghost">View all FAQs</a>
			</div>
		</div>
	</section>
	
	<!-- CTA Section -->
	<section class="pricing-cta section">
		<div class="container">
			<div class="cta-card glass-card-static glass-card-blue">
				<h2>Ready to get started?</h2>
				<p>Try HumanWriteup free with no credit card required.</p>
				<div class="cta-buttons">
					<a href="/ai-rewriter" class="btn btn-primary btn-lg">Try Rewriter Free</a>
					<a href="/ai-detector" class="btn btn-secondary btn-lg">Try Detector</a>
				</div>
			</div>
		</div>
	</section>
</div>

<style>
	.pricing-page {
		min-height: calc(100vh - 52px - 300px);
		width: 100%;
		max-width: 100vw;
		overflow-x: hidden;
	}
	
	/* Hero */
	.pricing-hero {
		padding: var(--space-16) 0 var(--space-12);
		text-align: center;
		background: var(--gradient-hero);
	}
	
	.pricing-hero h1 {
		font-size: var(--font-size-5xl);
		font-weight: var(--font-weight-bold);
		letter-spacing: -0.03em;
		margin-bottom: var(--space-4);
	}
	
	.hero-subtext {
		font-size: var(--font-size-xl);
		color: var(--color-text-secondary);
		max-width: 500px;
		margin: 0 auto;
	}
	
	/* Billing Toggle */
	.billing-toggle {
		display: inline-flex;
		gap: var(--space-1);
		padding: var(--space-1);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-full);
		margin-top: var(--space-8);
	}
	
	.toggle-option {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-5);
		border: none;
		background: transparent;
		color: var(--color-text-secondary);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		border-radius: var(--radius-full);
		cursor: pointer;
		transition: all 0.2s ease;
	}
	
	.toggle-option:hover {
		color: var(--color-text-primary);
	}
	
	.toggle-option.active {
		background: var(--color-bg-primary);
		color: var(--color-text-primary);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
	}
	
	.save-badge {
		padding: var(--space-0-5) var(--space-2);
		background: var(--color-success);
		color: white;
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-semibold);
		border-radius: var(--radius-full);
	}
	
	/* Plans Grid */
	.plans-section {
		padding: var(--space-12) 0 var(--space-16);
		margin-top: -var(--space-6);
	}
	
	.plans-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-6);
		max-width: 1200px;
		margin: 0 auto;
	}
	
	/* Plan Card */
	.plan-card {
		display: flex;
		flex-direction: column;
		padding: var(--space-8);
		position: relative;
		overflow: hidden;
	}
	
	.plan-card.highlighted {
		border-color: var(--color-accent);
		box-shadow: 0 8px 32px rgba(0, 113, 227, 0.15);
	}
	
	.plan-card.current {
		border-color: var(--color-success);
		background: rgba(48, 209, 88, 0.04);
	}
	
	.plan-badge {
		position: absolute;
		top: var(--space-4);
		right: var(--space-4);
		padding: var(--space-1) var(--space-3);
		background: var(--color-accent);
		color: white;
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-semibold);
		border-radius: var(--radius-full);
	}
	
	.plan-badge.current-badge {
		background: var(--color-success);
	}
	
	.plan-header {
		margin-bottom: var(--space-6);
	}
	
	.plan-name {
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-2);
	}
	
	.plan-description {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	/* Pricing */
	.plan-pricing {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
		margin-bottom: var(--space-4);
	}
	
	.plan-price {
		font-size: var(--font-size-4xl);
		font-weight: var(--font-weight-bold);
		color: var(--color-text-primary);
		letter-spacing: -0.02em;
	}
	
	.plan-price-note {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	/* Limit */
	.plan-limit {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
		padding: var(--space-4);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-lg);
		margin-bottom: var(--space-6);
	}
	
	.limit-value {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-accent);
	}
	
	.limit-label {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
	
	/* Features */
	.plan-features {
		list-style: none;
		flex-grow: 1;
		margin-bottom: var(--space-8);
	}
	
	.feature-item {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-2) 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
	
	.feature-icon {
		flex-shrink: 0;
		margin-top: 2px;
	}
	
	.feature-icon.check {
		color: var(--color-success);
	}
	
	.feature-icon.minus {
		color: var(--color-text-tertiary);
	}
	
	.feature-item.limitation {
		color: var(--color-text-tertiary);
	}
	
	/* CTA */
	.plan-cta {
		width: 100%;
		justify-content: center;
	}
	
	/* FAQ Preview */
	.pricing-faq {
		background: var(--color-bg-secondary);
	}
	
	.section-title {
		text-align: center;
		margin-bottom: var(--space-8);
	}
	
	.faq-list {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}
	
	.faq-item {
		padding: var(--space-6);
	}
	
	.faq-item h3 {
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-2);
	}
	
	.faq-item p {
		font-size: var(--font-size-sm);
		margin: 0;
		line-height: var(--line-height-relaxed);
	}
	
	.faq-more {
		text-align: center;
		margin-top: var(--space-6);
	}
	
	/* CTA Section */
	.pricing-cta {
		padding-bottom: var(--space-16);
	}
	
	.cta-card {
		text-align: center;
		padding: var(--space-12);
		max-width: 700px;
		margin: 0 auto;
	}
	
	.cta-card h2 {
		margin-bottom: var(--space-3);
	}
	
	.cta-card p {
		font-size: var(--font-size-lg);
		margin-bottom: var(--space-8);
	}
	
	.cta-buttons {
		display: flex;
		gap: var(--space-4);
		justify-content: center;
		flex-wrap: wrap;
	}
	
	/* Responsive */
	@media (max-width: 1024px) {
		.plans-grid {
			grid-template-columns: repeat(2, 1fr);
			max-width: 800px;
		}
	}
	
	@media (max-width: 768px) {
		.plans-grid {
			grid-template-columns: 1fr;
			max-width: 400px;
			margin: 0 auto;
		}
	}
	
	@media (max-width: 768px) {
		.pricing-hero {
			padding: var(--space-12) 0 var(--space-8);
		}
		
		.pricing-hero h1 {
			font-size: var(--font-size-4xl);
		}
		
		.hero-subtext {
			font-size: var(--font-size-lg);
		}
		
		.plan-card {
			padding: var(--space-6);
		}
		
		.cta-card {
			padding: var(--space-8);
		}
		
		.cta-buttons {
			flex-direction: column;
			align-items: center;
		}
		
		.plan-card {
			width: 100%;
			max-width: 100%;
			box-sizing: border-box;
		}
		
		.plan-name,
		.plan-description {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.hero-subtext {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
	}
</style>
