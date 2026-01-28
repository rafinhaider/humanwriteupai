<script lang="ts">
	import type { PageData } from './$types';
	
	export let data: PageData;
	
	// SEO data from server
	const seo = data.seo;
</script>

<svelte:head>
	<title>{seo.title} | AI Text Rewriter & Detector</title>
	<meta name="description" content={seo.description} />
	<link rel="canonical" href={seo.canonical} />
	
	<!-- Open Graph -->
	<meta property="og:title" content={seo.title} />
	<meta property="og:description" content={seo.description} />
	<meta property="og:url" content={seo.canonical} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="HumanWriteup" />
	
	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={seo.title} />
	<meta name="twitter:description" content={seo.description} />
</svelte:head>

<!-- Hero Section -->
<section class="hero">
	<div class="hero-bg"></div>
	<div class="container hero-content">
		<h1 class="hero-headline">Make AI text sound human.</h1>
		<p class="hero-subtext">
			Transform your AI-generated content into natural, engaging prose. 
			Secure processing. No data stored. Results in seconds.
		</p>
		<div class="hero-ctas">
			<a href="/ai-rewriter" class="btn btn-primary btn-lg">Try Rewriter</a>
			<a href="/ai-detector" class="btn btn-secondary btn-lg">Try Detector</a>
		</div>
	</div>
</section>

<!-- Trust Row -->
<section class="trust-section">
	<div class="container">
		<div class="trust-row">
			<div class="trust-item">
				<div class="trust-icon">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
						<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
					</svg>
				</div>
				<span class="trust-text">Server-side processing</span>
			</div>
			<div class="trust-divider"></div>
			<div class="trust-item">
				<div class="trust-icon">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
					</svg>
				</div>
				<span class="trust-text">Usage limits enforced</span>
			</div>
			<div class="trust-divider"></div>
			<div class="trust-item">
				<div class="trust-icon">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<circle cx="11" cy="11" r="8"></circle>
						<path d="m21 21-4.35-4.35"></path>
					</svg>
				</div>
				<span class="trust-text">SEO-first approach</span>
			</div>
		</div>
	</div>
</section>

<!-- Features Section -->
<section class="features-section section">
	<div class="container">
		<div class="section-header">
			<h2>Powerful AI writing tools</h2>
			<p class="section-subtext">Everything you need to create authentic, human-sounding content.</p>
		</div>
		
		<div class="features-grid">
			<!-- Rewriter Card -->
			<div class="glass-card glass-card-blue feature-card">
				<div class="feature-icon feature-icon-rewriter">
					<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
						<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
					</svg>
				</div>
				<h3>AI Text Rewriter</h3>
				<p>Transform AI-generated text into natural, human-like prose while preserving your original meaning and intent.</p>
				<a href="/ai-rewriter" class="feature-link">
					Start rewriting
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M5 12h14"></path>
						<path d="m12 5 7 7-7 7"></path>
					</svg>
				</a>
			</div>
			
			<!-- Detector Card -->
			<div class="glass-card glass-card-purple feature-card">
				<div class="feature-icon feature-icon-detector">
					<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
						<circle cx="12" cy="12" r="3"></circle>
					</svg>
				</div>
				<h3>AI Content Detector</h3>
				<p>Analyze text to get an informational assessment. Results are estimates only and should not be used as definitive proof.</p>
				<a href="/ai-detector" class="feature-link">
					Check content
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M5 12h14"></path>
						<path d="m12 5 7 7-7 7"></path>
					</svg>
				</a>
			</div>
			
			<!-- Usage Tracking Card -->
			<div class="glass-card glass-card-green feature-card">
				<div class="feature-icon feature-icon-usage">
					<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M3 3v18h18"></path>
						<path d="m19 9-5 5-4-4-3 3"></path>
					</svg>
				</div>
				<h3>Usage Tracking</h3>
				<p>Monitor your monthly word limits with clear dashboards. Upgrade anytime for higher limits.</p>
				<a href="/pricing" class="feature-link">
					View plans
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M5 12h14"></path>
						<path d="m12 5 7 7-7 7"></path>
					</svg>
				</a>
			</div>
		</div>
	</div>
</section>

	<!-- Disclaimer Preview -->
	<section class="disclaimer-section">
		<div class="container container-narrow">
			<div class="disclaimer-card glass-card-static glass-card-orange">
				<div class="disclaimer-icon">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<circle cx="12" cy="12" r="10"></circle>
						<line x1="12" y1="8" x2="12" y2="12"></line>
						<line x1="12" y1="16" x2="12.01" y2="16"></line>
					</svg>
				</div>
				<div class="disclaimer-content">
					<p class="disclaimer-title">About AI Detection</p>
					<p class="disclaimer-text">AI detection tools are experimental and results vary across different providers. Our detector provides informational estimates only and should not be relied upon as proof of AI or human authorship.</p>
				</div>
			</div>
		</div>
	</section>

<!-- Final CTA Section -->
<section class="cta-section section-lg">
	<div class="container">
		<div class="cta-content">
			<h2>Ready to humanize your content?</h2>
			<p class="cta-subtext">Start transforming your AI text today. No credit card required for free tier.</p>
			<div class="cta-buttons">
				<a href="/ai-rewriter" class="btn btn-primary btn-lg">Get Started Free</a>
				<a href="/pricing" class="btn btn-ghost">View Pricing</a>
			</div>
		</div>
	</div>
</section>

<style>
	/* Hero Section */
	.hero {
		position: relative;
		padding: var(--space-24) 0 var(--space-16);
		overflow: hidden;
		width: 100%;
		max-width: 100vw;
	}
	
	.hero-bg {
		position: absolute;
		inset: 0;
		background: var(--gradient-hero);
		z-index: -1;
	}
	
	.hero-bg::before {
		content: '';
		position: absolute;
		top: -50%;
		left: -50%;
		width: 200%;
		height: 200%;
		background: radial-gradient(circle at 30% 70%, rgba(0, 113, 227, 0.08) 0%, transparent 50%),
					radial-gradient(circle at 70% 30%, rgba(0, 199, 190, 0.06) 0%, transparent 50%);
		animation: float 20s ease-in-out infinite;
	}
	
	@keyframes float {
		0%, 100% { transform: translate(0, 0) rotate(0deg); }
		50% { transform: translate(2%, 2%) rotate(1deg); }
	}
	
	.hero-content {
		text-align: center;
		max-width: 800px;
		margin: 0 auto;
	}
	
	.hero-headline {
		font-size: var(--font-size-6xl);
		font-weight: var(--font-weight-bold);
		letter-spacing: -0.03em;
		line-height: 1.05;
		margin-bottom: var(--space-6);
		background: linear-gradient(135deg, var(--color-text-primary) 0%, #424245 100%);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}
	
	.hero-subtext {
		font-size: var(--font-size-xl);
		color: var(--color-text-secondary);
		line-height: var(--line-height-relaxed);
		max-width: 600px;
		margin: 0 auto var(--space-10);
	}
	
	.hero-ctas {
		display: flex;
		gap: var(--space-4);
		justify-content: center;
		flex-wrap: wrap;
	}
	
	/* Trust Section */
	.trust-section {
		padding: var(--space-8) 0;
		background: var(--color-bg-secondary);
		border-top: 1px solid rgba(0, 0, 0, 0.04);
		border-bottom: 1px solid rgba(0, 0, 0, 0.04);
	}
	
	.trust-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-8);
		flex-wrap: wrap;
	}
	
	.trust-item {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	
	.trust-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		background: var(--color-accent-light);
		border-radius: var(--radius-lg);
		color: var(--color-accent);
	}
	
	.trust-text {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
	}
	
	.trust-divider {
		width: 1px;
		height: 32px;
		background: rgba(0, 0, 0, 0.1);
	}
	
	/* Features Section */
	.section-header {
		text-align: center;
		margin-bottom: var(--space-12);
	}
	
	.section-subtext {
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
		margin-top: var(--space-4);
	}
	
	.features-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-6);
	}
	
	.feature-card {
		padding: var(--space-8);
		display: flex;
		flex-direction: column;
	}
	
	.feature-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 56px;
		height: 56px;
		border-radius: var(--radius-xl);
		margin-bottom: var(--space-6);
	}
	
	.feature-icon-rewriter {
		background: linear-gradient(135deg, rgba(0, 113, 227, 0.15) 0%, rgba(0, 113, 227, 0.05) 100%);
		color: var(--color-accent);
	}
	
	.feature-icon-detector {
		background: linear-gradient(135deg, rgba(175, 82, 222, 0.15) 0%, rgba(175, 82, 222, 0.05) 100%);
		color: #af52de;
	}
	
	.feature-icon-usage {
		background: linear-gradient(135deg, rgba(48, 209, 88, 0.15) 0%, rgba(48, 209, 88, 0.05) 100%);
		color: var(--color-success);
	}
	
	.feature-card h3 {
		font-size: var(--font-size-xl);
		margin-bottom: var(--space-3);
	}
	
	.feature-card p {
		font-size: var(--font-size-base);
		line-height: var(--line-height-relaxed);
		flex-grow: 1;
	}
	
	.feature-link {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		margin-top: var(--space-6);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-accent);
		transition: gap var(--transition-fast);
	}
	
	.feature-link:hover {
		gap: var(--space-3);
	}
	
	/* Disclaimer Section */
	.disclaimer-section {
		padding: var(--space-8) 0;
	}
	
	.disclaimer-card {
		display: flex;
		align-items: flex-start;
		gap: var(--space-4);
		padding: var(--space-6);
	}
	
	.disclaimer-icon {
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
	
	.disclaimer-content {
		flex: 1;
	}
	
	.disclaimer-title {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		margin-bottom: var(--space-1);
	}
	
	.disclaimer-text {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		line-height: var(--line-height-relaxed);
	}
	
	/* CTA Section */
	.cta-section {
		background: var(--gradient-hero);
	}
	
	.cta-content {
		text-align: center;
		max-width: 600px;
		margin: 0 auto;
	}
	
	.cta-content h2 {
		margin-bottom: var(--space-4);
	}
	
	.cta-subtext {
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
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
		.features-grid {
			grid-template-columns: 1fr;
			max-width: 500px;
			margin: 0 auto;
		}
	}
	
	@media (max-width: 768px) {
		.hero {
			padding: var(--space-16) 0 var(--space-12);
		}
		
		.hero-headline {
			font-size: var(--font-size-4xl);
		}
		
		.hero-subtext {
			font-size: var(--font-size-lg);
		}
		
		.hero-ctas {
			flex-direction: column;
			width: 100%;
			max-width: 320px;
			margin-left: auto;
			margin-right: auto;
		}
		
		.hero-ctas .btn {
			width: 100%;
			justify-content: center;
		}
		
		.trust-row {
			flex-direction: column;
			gap: var(--space-4);
		}
		
		.trust-divider {
			display: none;
		}
		
		.disclaimer-card {
			flex-direction: column;
			text-align: center;
			align-items: center;
		}
		
		.cta-buttons {
			flex-direction: column;
			width: 100%;
			max-width: 280px;
			margin-left: auto;
			margin-right: auto;
		}
		
		.cta-buttons .btn {
			width: 100%;
			justify-content: center;
		}
	}
	
	@media (max-width: 480px) {
		.hero {
			padding: var(--space-12) 0 var(--space-8);
		}
		
		.hero-content {
			padding: 0 var(--space-3);
		}
		
		.hero-headline {
			font-size: var(--font-size-3xl);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.hero-subtext {
			font-size: var(--font-size-base);
			margin-bottom: var(--space-8);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.trust-section {
			padding: var(--space-6) 0;
		}
		
		.trust-item {
			width: 100%;
			justify-content: center;
		}
		
		.trust-text {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.feature-card {
			padding: var(--space-6);
		}
		
		.feature-icon {
			width: 48px;
			height: 48px;
			margin-bottom: var(--space-4);
		}
		
		.feature-card h3 {
			font-size: var(--font-size-lg);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.feature-card p {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.section-header h2 {
			font-size: var(--font-size-2xl);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.cta-content h2 {
			font-size: var(--font-size-2xl);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.disclaimer-text {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
	}
</style>
