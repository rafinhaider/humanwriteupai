<script lang="ts">
	import type { PageData } from './$types';
	
	export let data: PageData;
	
	const { seo, faqs, categories } = data;
	
	// Track which FAQ items are open (for accessible accordion)
	let openItems: Set<string> = new Set();
	
	function toggleItem(id: string) {
		if (openItems.has(id)) {
			openItems.delete(id);
		} else {
			openItems.add(id);
		}
		openItems = openItems; // Trigger reactivity
	}
	
	function handleKeydown(event: KeyboardEvent, id: string) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			toggleItem(id);
		}
	}
	
	// Group FAQs by category
	function getFaqsByCategory(category: string) {
		return faqs.filter(f => f.category === category);
	}
	
	// Generate FAQPage schema
	const faqSchema = {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		"mainEntity": faqs.map(faq => ({
			"@type": "Question",
			"name": faq.question,
			"acceptedAnswer": {
				"@type": "Answer",
				"text": faq.answer
			}
		}))
	};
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
	
	<!-- Schema.org FAQPage -->
	{@html `<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`}
</svelte:head>

<div class="faq-page">
	<!-- Hero Section -->
	<section class="faq-hero">
		<div class="container">
			<h1>Frequently Asked Questions</h1>
			<p class="hero-subtext">Everything you need to know about HumanWriteup</p>
		</div>
	</section>
	
	<!-- Important Notice -->
	<section class="notice-section">
		<div class="container container-narrow">
			<div class="notice-card glass-card-static glass-card-orange">
				<div class="notice-icon">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<circle cx="12" cy="12" r="10"></circle>
						<line x1="12" y1="8" x2="12" y2="12"></line>
						<line x1="12" y1="16" x2="12.01" y2="16"></line>
					</svg>
				</div>
				<div class="notice-content">
					<p class="notice-title">Important: About AI Detection</p>
					<p class="notice-text">AI detection tools are experimental and inconsistent. Results are informational only and should not be used as definitive proof of AI or human authorship.</p>
				</div>
			</div>
		</div>
	</section>
	
	<!-- FAQ Sections -->
	<section class="faq-content section">
		<div class="container container-narrow">
			{#each categories as category}
				<div class="faq-category">
					<h2 class="category-title">{category}</h2>
					
					<div class="accordion" role="region" aria-label="{category} questions">
						{#each getFaqsByCategory(category) as faq}
							{@const isOpen = openItems.has(faq.id)}
							<div class="accordion-item glass-card-static glass-card-blue" class:open={isOpen}>
								<button
									class="accordion-trigger"
									id="trigger-{faq.id}"
									aria-expanded={isOpen}
									aria-controls="content-{faq.id}"
									on:click={() => toggleItem(faq.id)}
									on:keydown={(e) => handleKeydown(e, faq.id)}
								>
									<span class="accordion-title">{faq.question}</span>
									<span class="accordion-icon" class:open={isOpen}>
										<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
											<polyline points="6 9 12 15 18 9"></polyline>
										</svg>
									</span>
								</button>
								
								<div
									class="accordion-content"
									id="content-{faq.id}"
									role="region"
									aria-labelledby="trigger-{faq.id}"
									hidden={!isOpen}
								>
									<div class="accordion-body">
										<p>{faq.answer}</p>
									</div>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</section>
	
	<!-- Contact CTA -->
	<section class="faq-cta section">
		<div class="container">
			<div class="cta-card glass-card-static glass-card-green">
				<h2>Still have questions?</h2>
				<p>Can't find what you're looking for? We're here to help.</p>
				<a href="mailto:support@humanwriteup.com" class="btn btn-primary">Contact Support</a>
			</div>
		</div>
	</section>
</div>

<style>
	.faq-page {
		min-height: calc(100vh - 52px - 300px);
	}
	
	/* Hero */
	.faq-hero {
		padding: var(--space-16) 0 var(--space-12);
		text-align: center;
		background: linear-gradient(180deg, #dcfce7 0%, #f0fdf4 100%);
	}
	
	.faq-hero h1 {
		font-size: var(--font-size-5xl);
		font-weight: var(--font-weight-bold);
		letter-spacing: -0.03em;
		margin-bottom: var(--space-4);
	}
	
	.hero-subtext {
		font-size: var(--font-size-xl);
		color: var(--color-text-secondary);
	}
	
	/* Notice */
	.notice-section {
		padding: var(--space-8) 0;
		margin-top: -var(--space-4);
	}
	
	.notice-card {
		display: flex;
		align-items: flex-start;
		gap: var(--space-4);
		padding: var(--space-6);
		border-left: 4px solid var(--color-warning);
	}
	
	.notice-icon {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		background: rgba(255, 159, 10, 0.12);
		border-radius: var(--radius-md);
		color: var(--color-warning);
	}
	
	.notice-content {
		flex: 1;
	}
	
	.notice-title {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		margin-bottom: var(--space-1);
	}
	
	.notice-text {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		line-height: var(--line-height-relaxed);
		margin: 0;
	}
	
	/* FAQ Content */
	.faq-category {
		margin-bottom: var(--space-12);
	}
	
	.faq-category:last-child {
		margin-bottom: 0;
	}
	
	.category-title {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-4);
		padding-bottom: var(--space-2);
		border-bottom: 1px solid rgba(0, 0, 0, 0.08);
	}
	
	/* Accordion */
	.accordion {
		display: flex;
		flex-direction: column;
		gap: 0;
	}
	
	.accordion-item {
		overflow: hidden;
		transition: all var(--transition-base);
		border-bottom: 1px solid rgba(0, 0, 0, 0.08);
		border-radius: 0;
		box-shadow: none;
		background: transparent;
		border-left: none;
		border-right: none;
		border-top: none;
	}
	
	.accordion-item:first-child {
		border-top: 1px solid rgba(0, 0, 0, 0.08);
	}
	
	.accordion-item:hover {
		transform: none;
		box-shadow: none;
		background: transparent;
	}
	
	.accordion-item.open {
		box-shadow: none;
		background: transparent;
	}
	
	.accordion-trigger {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		padding: 20px 0;
		background: transparent;
		border: none;
		cursor: pointer;
		text-align: left;
		font-family: var(--font-family);
		transition: background var(--transition-fast);
	}
	
	.accordion-trigger:hover {
		background: transparent;
	}
	
	.accordion-trigger:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
		border-radius: var(--radius-sm);
	}
	
	.accordion-title {
		font-size: 1rem;
		font-weight: 500;
		color: var(--color-text-primary);
		line-height: var(--line-height-snug);
	}
	
	.accordion-icon {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		color: var(--color-text-tertiary);
		transition: transform var(--transition-base);
	}
	
	.accordion-icon.open {
		transform: rotate(180deg);
	}
	
	.accordion-content {
		overflow: hidden;
	}
	
	.accordion-content[hidden] {
		display: none;
	}
	
	.accordion-body {
		padding: 0 0 20px 0;
	}
	
	.accordion-body p {
		font-size: var(--font-size-sm);
		line-height: 1.6;
		color: #6b7280;
		margin: 0;
	}
	
	/* CTA */
	.faq-cta {
		background: #fafafa;
	}
	
	.cta-card {
		text-align: center;
		padding: var(--space-12);
		max-width: 600px;
		margin: 0 auto;
	}
	
	.cta-card h2 {
		margin-bottom: var(--space-3);
	}
	
	.cta-card p {
		font-size: var(--font-size-lg);
		margin-bottom: var(--space-6);
	}
	
	/* Responsive */
	@media (max-width: 768px) {
		.faq-hero {
			padding: var(--space-12) 0 var(--space-8);
		}
		
		.faq-hero h1 {
			font-size: var(--font-size-4xl);
		}
		
		.hero-subtext {
			font-size: var(--font-size-lg);
		}
		
		.notice-card {
			flex-direction: column;
			text-align: center;
			align-items: center;
		}
		
		.accordion-trigger {
			padding: var(--space-4) var(--space-5);
		}
		
		.accordion-body {
			padding: 0 var(--space-5) var(--space-5);
		}
		
		.cta-card {
			padding: var(--space-8);
		}
	}
</style>
