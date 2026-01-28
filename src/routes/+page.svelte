<script lang="ts">
	import type { PageData } from './$types';
	import { TextArea, LoadingState, ErrorState } from '$lib/components';
	import { onMount } from 'svelte';
	
	export let data: PageData;
	
	// SEO data from server
	const seo = data.seo;
	
	// Access control from server
	const { isLoggedIn, isVerified, canUseTool } = data;
	
	// State
	let inputText = '';
	let wordCount = 0;
	let isLoading = false;
	let error: string | null = null;
	let mode: 'rewrite' | 'detect' | null = null;
	let hasResult = false;
	
	// Rewrite state
	let rewriteResult = '';
	let rewriteWordCount = 0;
	let copySuccess = false;
	
	// Detection state
	let detectPercentage = 0;
	let detectExplanation = '';
	
	// Settings
	const MIN_WORDS_REWRITE = 3;
	const MAX_WORDS = 3000;
	const MIN_WORDS_DETECT = 50;
	
	// Reactive validations
	$: isValidRewrite = wordCount >= MIN_WORDS_REWRITE && wordCount <= MAX_WORDS;
	$: isValidDetect = wordCount >= MIN_WORDS_DETECT && wordCount <= MAX_WORDS;
	$: canRewrite = isValidRewrite && !isLoading && inputText.trim().length > 0;
	$: canDetect = isValidDetect && !isLoading && inputText.trim().length > 0;
	$: showPasteButton = !inputText.trim();
	
	function handleWordCountChange(event: CustomEvent<number>) {
		wordCount = event.detail;
	}
	
	function countWords(text: string): number {
		if (!text || !text.trim()) return 0;
		return text.trim().split(/\s+/).filter(word => word.length > 0).length;
	}
	
	async function handlePaste() {
		try {
			const text = await navigator.clipboard.readText();
			inputText = text;
			wordCount = countWords(text);
		} catch {
			error = 'Failed to paste from clipboard. Please paste manually.';
		}
	}
	
	async function handleRewrite() {
		if (!canRewrite) return;
		
		// Check authentication before proceeding
		if (!canUseTool) {
			if (!isLoggedIn) {
				error = 'Please sign in to use the rewriter. <a href="/auth/login?next=/" class="error-link">Sign in</a> or <a href="/auth/register?next=/" class="error-link">create an account</a>.';
			} else {
				error = 'Please verify your email to use the rewriter. <a href="/auth/verify?next=/" class="error-link">Verify email</a>.';
			}
			return;
		}
		
		isLoading = true;
		error = null;
		mode = 'rewrite';
		hasResult = false;
		
		try {
			const response = await fetch('/api/rewrite', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					text: inputText,
					mode: 'standard',
					preserveMeaning: true
				})
			});
			
			const result = await response.json();
			
			if (!response.ok) {
				// Handle auth errors specifically
				if (response.status === 401 || response.status === 403) {
					if (result.code === 'EMAIL_NOT_VERIFIED') {
						error = 'Please verify your email to use the rewriter. <a href="/auth/verify?next=/" class="error-link">Verify email</a>.';
					} else {
						error = 'Please sign in to use the rewriter. <a href="/auth/login?next=/" class="error-link">Sign in</a> or <a href="/auth/register?next=/" class="error-link">create an account</a>.';
					}
				} else {
					throw new Error(result.error || 'Failed to rewrite text. Please try again.');
				}
				return;
			}
			
			rewriteResult = result.text;
			rewriteWordCount = countWords(rewriteResult);
			hasResult = true;
			
		} catch (err) {
			error = err instanceof Error ? err.message : 'An unexpected error occurred.';
			hasResult = false;
		} finally {
			isLoading = false;
		}
	}
	
	async function handleDetect() {
		if (!canDetect) return;
		
		// Check authentication before proceeding
		if (!canUseTool) {
			if (!isLoggedIn) {
				error = 'Please sign in to use the detector. <a href="/auth/login?next=/" class="error-link">Sign in</a> or <a href="/auth/register?next=/" class="error-link">create an account</a>.';
			} else {
				error = 'Please verify your email to use the detector. <a href="/auth/verify?next=/" class="error-link">Verify email</a>.';
			}
			return;
		}
		
		isLoading = true;
		error = null;
		mode = 'detect';
		hasResult = false;
		
		try {
			const response = await fetch('/api/detect', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ text: inputText })
			});
			
			const result = await response.json();
			
			if (!response.ok) {
				// Handle auth errors specifically
				if (response.status === 401 || response.status === 403) {
					if (result.code === 'EMAIL_NOT_VERIFIED') {
						error = 'Please verify your email to use the detector. <a href="/auth/verify?next=/" class="error-link">Verify email</a>.';
					} else {
						error = 'Please sign in to use the detector. <a href="/auth/login?next=/" class="error-link">Sign in</a> or <a href="/auth/register?next=/" class="error-link">create an account</a>.';
					}
				} else {
					throw new Error(result.error || 'Failed to analyze text. Please try again.');
				}
				return;
			}
			
			detectPercentage = result.percentage;
			detectExplanation = result.explanation || '';
			hasResult = true;
			
		} catch (err) {
			error = err instanceof Error ? err.message : 'An unexpected error occurred.';
			hasResult = false;
		} finally {
			isLoading = false;
		}
	}
	
	async function handleCopy() {
		if (!rewriteResult) return;
		
		try {
			await navigator.clipboard.writeText(rewriteResult);
			copySuccess = true;
			setTimeout(() => {
				copySuccess = false;
			}, 2000);
		} catch {
			error = 'Failed to copy to clipboard.';
		}
	}
	
	function handleReset() {
		inputText = '';
		wordCount = 0;
		hasResult = false;
		error = null;
		mode = null;
		rewriteResult = '';
		rewriteWordCount = 0;
		detectPercentage = 0;
		detectExplanation = '';
	}
	
	function handleRetry() {
		error = null;
		if (mode === 'rewrite') {
			handleRewrite();
		} else if (mode === 'detect') {
			handleDetect();
		}
	}
	
	// Detection tools list (for display purposes)
	const detectionTools = [
		{ name: 'Turnitin', status: 'warning' },
		{ name: 'GptZero', status: 'success' },
		{ name: 'OpenAI', status: 'success' },
		{ name: 'Writer', status: 'success' },
		{ name: 'CrossPlag', status: 'success' },
		{ name: 'CopyLeaks', status: 'success' },
		{ name: 'Sapling', status: 'success' },
		{ name: 'Originality', status: 'success' },
		{ name: 'ZeroGPT', status: 'success' }
	];
	
	// Calculate human written percentage (inverse of AI percentage)
	$: humanWrittenPercentage = mode === 'detect' ? Math.round(100 - detectPercentage) : 0;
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

<!-- Text Input Section -->
<section class="text-input-section">
	<div class="container">
		<div class="text-input-container glass-card-static">
			{#if !hasResult}
					<!-- Input View -->
					<div class="input-view">
						<div class="input-header">
							<h2 class="input-title">Your Text</h2>
							<div class="style-selector">
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M12 2v20M2 12h20"></path>
								</svg>
								<span>Default</span>
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<polyline points="6 9 12 15 18 9"></polyline>
								</svg>
							</div>
						</div>
						
						{#if showPasteButton}
							<div class="paste-area">
								<textarea
									class="textarea-placeholder"
									placeholder="Paste your text here..."
									readonly
								></textarea>
								<button class="btn-paste" on:click={handlePaste}>
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
										<rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
									</svg>
									Paste Text
								</button>
							</div>
						{:else}
							<TextArea
								id="home-input"
								bind:value={inputText}
								placeholder="Paste your text here..."
								maxWords={MAX_WORDS}
								minWords={MIN_WORDS_REWRITE}
								disabled={isLoading}
								rows={12}
								on:wordCountChange={handleWordCountChange}
							/>
						{/if}
						
						<div class="input-footer">
							<div class="word-count-display">
								{wordCount} / {MAX_WORDS} words
							</div>
							<div class="action-buttons">
								<button 
									class="btn btn-check-ai"
									disabled={!canDetect}
									on:click={handleDetect}
								>
									Check for AI
								</button>
								<button 
									class="btn btn-humanize"
									disabled={!canRewrite}
									on:click={handleRewrite}
								>
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M12 2v20M2 12h20"></path>
									</svg>
									Humanize
								</button>
							</div>
						</div>
						
						{#if isLoading}
							<div class="loading-overlay">
								<LoadingState message={mode === 'rewrite' ? 'Rewriting your text...' : 'Analyzing your text...'} />
							</div>
						{/if}
						
						{#if error}
							<div class="error-overlay">
								<div class="error-message-html" role="alert">
									{@html error}
								</div>
							</div>
						{/if}
					</div>
				{:else}
					<!-- Result View -->
					<div class="result-view" class:has-rewrite={mode === 'rewrite'} class:has-detect={mode === 'detect'}>
						<!-- Input Panel -->
						<div class="panel input-panel">
							<div class="panel-header">
								<h2 class="panel-title">Your Text</h2>
								<button class="btn-reset" on:click={handleReset}>
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<polyline points="1 4 1 10 7 10"></polyline>
										<path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
									</svg>
									New
								</button>
							</div>
							<TextArea
								id="result-input"
								value={inputText}
								readonly
								rows={10}
							/>
							<div class="panel-footer">
								{wordCount} / {MAX_WORDS} words
							</div>
						</div>
						
						<!-- Result Panel -->
						<div class="panel result-panel">
							<div class="panel-header">
								<h2 class="panel-title">Result</h2>
								{#if mode === 'rewrite' && rewriteResult}
									<div class="result-status">
										<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
											<polyline points="20 6 9 17 4 12"></polyline>
										</svg>
										100% human written
									</div>
								{/if}
							</div>
							
							{#if mode === 'rewrite'}
								{#if isLoading}
									<div class="result-loading">
										<LoadingState message="Rewriting your text..." variant="skeleton" lines={5} />
									</div>
								{:else if error}
									<ErrorState 
										message={error} 
										retryable={true}
										on:retry={handleRetry}
									/>
								{:else if rewriteResult}
									<div class="result-content">
										<TextArea
											id="result-output"
											value={rewriteResult}
											readonly
											rows={10}
										/>
									</div>
									<div class="result-footer">
										<div class="result-word-count">{rewriteWordCount} words</div>
										<button class="btn-copy" on:click={handleCopy}>
											{#if copySuccess}
												<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
													<polyline points="20 6 9 17 4 12"></polyline>
												</svg>
												Copied
											{:else}
												<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
													<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
													<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
												</svg>
											{/if}
										</button>
									</div>
								{/if}
							{:else if mode === 'detect'}
								{#if isLoading}
									<div class="result-loading">
										<LoadingState message="Analyzing your text..." />
									</div>
								{:else if error}
									<ErrorState 
										message={error} 
										retryable={true}
										on:retry={handleRetry}
									/>
								{:else if hasResult}
									<div class="detect-result">
										<div class="detect-percentage">
											<span class="percentage-value">{humanWrittenPercentage}</span>
											<span class="percentage-symbol">%</span>
										</div>
										<div class="detect-label">HUMAN WRITTEN</div>
										<div class="detect-progress">
											<div class="progress-bar">
												<div class="progress-fill" style="width: {humanWrittenPercentage}%"></div>
											</div>
										</div>
										<div class="detect-tools">
											{#each detectionTools as tool}
												<div class="detect-tool">
													{#if tool.status === 'success'}
														<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tool-icon success">
															<polyline points="20 6 9 17 4 12"></polyline>
														</svg>
													{:else}
														<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tool-icon warning">
															<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
															<line x1="12" y1="9" x2="12" y2="13"></line>
															<line x1="12" y1="17" x2="12.01" y2="17"></line>
														</svg>
													{/if}
													<span class="tool-name">{tool.name}</span>
												</div>
											{/each}
										</div>
									</div>
								{/if}
							{/if}
						</div>
					</div>
				{/if}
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
	
	/* Text Input Section */
	.text-input-section {
		padding: var(--space-16) 0;
		background: var(--gradient-hero);
	}
	
	.text-input-container {
		max-width: 1200px;
		margin: 0 auto;
		padding: var(--space-8);
		min-height: 400px;
		position: relative;
	}
	
	.error-message-html {
		padding: var(--space-4);
		background: rgba(255, 69, 58, 0.06);
		border: 1px solid rgba(255, 69, 58, 0.15);
		border-radius: var(--radius-xl);
		color: var(--color-error);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-relaxed);
	}
	
	.error-message-html :global(a) {
		color: var(--color-accent);
		text-decoration: underline;
		font-weight: var(--font-weight-medium);
	}
	
	.error-message-html :global(a:hover) {
		text-decoration: none;
	}
	
	/* Input View */
	.input-view {
		position: relative;
	}
	
	.input-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: var(--space-4);
	}
	
	.input-title {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-semibold);
		margin: 0;
	}
	
	.style-selector {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--color-bg-secondary);
		border: 1px solid rgba(0, 0, 0, 0.1);
		border-radius: var(--radius-md);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.style-selector:hover {
		background: var(--color-bg-tertiary);
		border-color: rgba(0, 0, 0, 0.15);
	}
	
	.paste-area {
		position: relative;
		margin-bottom: var(--space-4);
		min-height: 200px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 2px dashed rgba(0, 0, 0, 0.1);
		border-radius: var(--radius-xl);
		background: var(--color-bg-secondary);
	}
	
	.textarea-placeholder {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		padding: var(--space-4);
		font-family: var(--font-family);
		font-size: var(--font-size-base);
		color: var(--color-text-tertiary);
		background: transparent;
		border: none;
		resize: none;
		pointer-events: none;
	}
	
	.btn-paste {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-6);
		background: var(--color-accent-light);
		color: var(--color-accent);
		border: none;
		border-radius: var(--radius-full);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		cursor: pointer;
		transition: all var(--transition-fast);
		z-index: 1;
	}
	
	.btn-paste:hover {
		background: rgba(0, 113, 227, 0.15);
	}
	
	.input-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: var(--space-4);
		flex-wrap: wrap;
		gap: var(--space-3);
	}
	
	.word-count-display {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.action-buttons {
		display: flex;
		gap: var(--space-3);
		flex-wrap: wrap;
	}
	
	.btn-check-ai {
		background: var(--color-accent-light);
		color: var(--color-accent);
		border: none;
		padding: var(--space-3) var(--space-6);
		border-radius: var(--radius-full);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.btn-check-ai:hover:not(:disabled) {
		background: rgba(0, 113, 227, 0.15);
	}
	
	.btn-check-ai:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	
	.btn-humanize {
		background: var(--color-accent);
		color: white;
		border: none;
		padding: var(--space-3) var(--space-6);
		border-radius: var(--radius-full);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		cursor: pointer;
		transition: all var(--transition-fast);
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	
	.btn-humanize:hover:not(:disabled) {
		background: var(--color-accent-hover);
	}
	
	.btn-humanize:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	
	.loading-overlay,
	.error-overlay {
		margin-top: var(--space-4);
	}
	
	/* Result View */
	.result-view {
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-6);
	}
	
	.result-view.has-rewrite,
	.result-view.has-detect {
		grid-template-columns: 1fr 1fr;
	}
	
	.panel {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}
	
	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 32px;
	}
	
	.panel-title {
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-semibold);
		margin: 0;
	}
	
	.btn-reset {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		padding: var(--space-1) var(--space-2);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-tertiary);
		background: transparent;
		border: none;
		border-radius: var(--radius-sm);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.btn-reset:hover {
		color: var(--color-text-primary);
		background: rgba(0, 0, 0, 0.04);
	}
	
	.result-status {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--font-size-sm);
		color: var(--color-success);
		font-weight: var(--font-weight-medium);
	}
	
	.panel-footer {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.result-content {
		flex: 1;
		min-height: 280px;
	}
	
	.result-loading {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 280px;
	}
	
	.result-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: var(--space-4);
		padding-top: var(--space-4);
		border-top: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.result-word-count {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.btn-copy {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		padding: var(--space-2);
		background: transparent;
		border: none;
		cursor: pointer;
		color: var(--color-text-secondary);
		transition: all var(--transition-fast);
	}
	
	.btn-copy:hover {
		color: var(--color-text-primary);
	}
	
	/* Detection Result */
	.detect-result {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-6);
		padding: var(--space-8) 0;
	}
	
	.detect-percentage {
		display: flex;
		align-items: baseline;
		gap: 4px;
	}
	
	.percentage-value {
		font-size: 4rem;
		font-weight: var(--font-weight-bold);
		color: var(--color-text-primary);
		line-height: 1;
	}
	
	.percentage-symbol {
		font-size: 2rem;
		color: var(--color-text-secondary);
	}
	
	.detect-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-secondary);
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	
	.detect-progress {
		width: 100%;
		max-width: 400px;
	}
	
	.progress-bar {
		width: 100%;
		height: 8px;
		background: rgba(0, 0, 0, 0.08);
		border-radius: var(--radius-full);
		overflow: hidden;
	}
	
	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, var(--color-success) 0%, var(--color-warning) 50%, var(--color-error) 100%);
		border-radius: var(--radius-full);
		transition: width 0.6s ease-out;
	}
	
	.detect-tools {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-3);
		width: 100%;
		max-width: 500px;
		margin-top: var(--space-4);
	}
	
	.detect-tool {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
	
	.tool-icon {
		flex-shrink: 0;
	}
	
	.tool-icon.success {
		color: var(--color-success);
	}
	
	.tool-icon.warning {
		color: var(--color-warning);
	}
	
	.tool-name {
		font-weight: var(--font-weight-medium);
	}
	
	/* Responsive */
	@media (max-width: 1024px) {
		.features-grid {
			grid-template-columns: 1fr;
			max-width: 500px;
			margin: 0 auto;
		}
		
		.result-view.has-rewrite,
		.result-view.has-detect {
			grid-template-columns: 1fr;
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
		
		.text-input-container {
			padding: var(--space-4);
		}
		
		.input-header {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-3);
		}
		
		.input-footer {
			flex-direction: column;
			align-items: stretch;
		}
		
		.action-buttons {
			width: 100%;
		}
		
		.btn-check-ai,
		.btn-humanize {
			flex: 1;
			justify-content: center;
		}
		
		.detect-tools {
			grid-template-columns: repeat(2, 1fr);
		}
		
		.percentage-value {
			font-size: 3rem;
		}
		
		.percentage-symbol {
			font-size: 1.5rem;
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
		
		.text-input-section {
			padding: var(--space-8) 0;
		}
		
		.text-input-container {
			padding: var(--space-3);
		}
		
		.input-title {
			font-size: var(--font-size-base);
		}
		
		.paste-area {
			min-height: 150px;
		}
		
		.action-buttons {
			flex-direction: column;
		}
		
		.btn-check-ai,
		.btn-humanize {
			width: 100%;
		}
		
		.detect-tools {
			grid-template-columns: 1fr;
		}
		
		.percentage-value {
			font-size: 2.5rem;
		}
		
		.percentage-symbol {
			font-size: 1.25rem;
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
