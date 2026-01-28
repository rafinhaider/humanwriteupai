<script lang="ts">
	import type { PageData } from './$types';
	import { TextArea, UsageMeter, LoadingState, ErrorState, DetectorGauge } from '$lib/components';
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
	let hasResult = false;
	
	// Result state
	let resultPercentage = 0;
	let resultExplanation = '';
	
	// Usage state (only loaded if user can use tool)
	let usageLoading = canUseTool;
	let usage = { used: 0, limit: 500, period: 'monthly' as const };
	
	// Settings
	const MIN_WORDS = 50;
	const MAX_WORDS = 500;
	
	// Mandatory disclaimer - ALWAYS visible per PRD requirements
	const DISCLAIMER = 'AI detection tools are experimental and inconsistent. Results are informational only and should not be used as definitive proof of AI or human authorship.';
	
	// Reactive validations
	$: isValidInput = wordCount >= MIN_WORDS && wordCount <= MAX_WORDS;
	$: isOverLimit = wordCount > MAX_WORDS;
	$: canSubmit = isValidInput && !isLoading && inputText.trim().length > 0 && canUseTool;
	
	// Fetch usage on mount (only if user can use tool)
	onMount(async () => {
		if (!canUseTool) {
			usageLoading = false;
			return;
		}
		
		try {
			const res = await fetch('/api/usage');
			if (res.ok) {
				const data = await res.json();
				if (data.used !== undefined && data.limit !== undefined) {
					usage = { 
						used: data.used, 
						limit: data.limit, 
						period: data.period || 'monthly' 
					};
				}
			}
		} catch {
			// Silently fail - use placeholder values
		} finally {
			usageLoading = false;
		}
	});
	
	function handleWordCountChange(event: CustomEvent<number>) {
		wordCount = event.detail;
	}
	
	async function handleSubmit() {
		if (!canSubmit) return;
		
		isLoading = true;
		error = null;
		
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
				throw new Error(result.error || 'Failed to analyze text. Please try again.');
			}
			
			resultPercentage = result.percentage;
			resultExplanation = result.explanation || '';
			hasResult = true;
			
			// Update usage count locally
			usage = { ...usage, used: usage.used + wordCount };
			
		} catch (err) {
			error = err instanceof Error ? err.message : 'An unexpected error occurred.';
			hasResult = false;
		} finally {
			isLoading = false;
		}
	}
	
	function handleReset() {
		inputText = '';
		wordCount = 0;
		hasResult = false;
		error = null;
		resultPercentage = 0;
		resultExplanation = '';
	}
	
	function handleRetry() {
		error = null;
		handleSubmit();
	}
</script>

<svelte:head>
	<title>{seo?.title || 'AI Content Detector'} | HumanWriteup</title>
	<meta name="description" content={seo?.description || 'Analyze text to get an informational AI detection score. Results are experimental estimates only.'} />
	<link rel="canonical" href={seo?.canonical || 'https://humanwriteup.com/ai-detector'} />
	
	<!-- Open Graph -->
	<meta property="og:title" content={seo?.title || 'AI Content Detector - HumanWriteup'} />
	<meta property="og:description" content="Analyze text to get an informational AI detection score. Results are experimental estimates only." />
	<meta property="og:url" content="https://humanwriteup.com/ai-detector" />
	<meta property="og:type" content="website" />
</svelte:head>

<div class="detector-page">
	<!-- Prominent Disclaimer Banner - ALWAYS visible -->
	<div class="disclaimer-banner">
		<div class="container">
			<div class="disclaimer-content">
				<svg class="disclaimer-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="12" cy="12" r="10"></circle>
					<line x1="12" y1="8" x2="12" y2="12"></line>
					<line x1="12" y1="16" x2="12.01" y2="16"></line>
				</svg>
				<p class="disclaimer-text">{DISCLAIMER}</p>
			</div>
		</div>
	</div>
	
	<!-- Page Header -->
	<section class="page-header">
		<div class="container">
			<h1>AI Content Detector</h1>
			<p class="page-description">Analyze text to receive an informational AI probability score. Results are estimates and should not be relied upon as proof.</p>
		</div>
	</section>
	
	<!-- Auth Gate: Show login/verification prompt if not authorized -->
	{#if !canUseTool}
		<section class="auth-gate-section">
			<div class="container">
				<div class="auth-gate glass-card-static glass-card-purple">
					{#if !isLoggedIn}
						<!-- Not logged in -->
						<div class="auth-icon">
							<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
								<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
								<polyline points="10 17 15 12 10 7"></polyline>
								<line x1="15" y1="12" x2="3" y2="12"></line>
							</svg>
						</div>
						<h2>Sign in to use the AI Detector</h2>
						<p>Create a free account to analyze your text for AI-generated content.</p>
						<div class="auth-actions">
							<a href="/auth/login?next=/ai-detector" class="btn btn-primary btn-lg">Sign In</a>
							<a href="/auth/register?next=/ai-detector" class="btn btn-secondary btn-lg">Create Account</a>
						</div>
						<p class="auth-note">Free accounts get 500 words per month. No credit card required.</p>
					{:else}
						<!-- Logged in but not verified -->
						<div class="auth-icon verification">
							<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
								<rect x="2" y="4" width="20" height="16" rx="2"></rect>
								<path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
							</svg>
						</div>
						<h2>Verify your email to continue</h2>
						<p>Please check your inbox and click the verification link to use the AI detector.</p>
						<div class="auth-actions">
							<a href="/auth/verify?next=/ai-detector" class="btn btn-primary btn-lg">Verify Email</a>
						</div>
						<p class="auth-note">Check your spam folder if you don't see the email.</p>
					{/if}
				</div>
			</div>
		</section>
	{:else}
		<!-- Authorized: Show tool -->
		
		<!-- Usage Meter -->
		<section class="usage-section">
			<div class="container">
				<UsageMeter 
					used={usage.used} 
					limit={usage.limit} 
					period={usage.period}
					loading={usageLoading}
					compact
				/>
			</div>
		</section>
		
		<!-- Main Workspace -->
		<section class="workspace-section">
			<div class="container">
				<div class="workspace glass-card-static glass-card-purple">
				{#if hasResult && !isLoading}
					<!-- Results View -->
					<div class="results-view">
						<div class="results-header">
							<h2 class="results-title">Analysis Results</h2>
							<button class="btn-reset" on:click={handleReset}>
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<polyline points="1 4 1 10 7 10"></polyline>
									<path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
								</svg>
								Analyze New Text
							</button>
						</div>
						
						<div class="results-content">
							<!-- Gauge -->
							<div class="gauge-section">
								<DetectorGauge 
									percentage={resultPercentage}
									explanation={resultExplanation}
									size="lg"
								/>
							</div>
							
							<!-- Result Disclaimer -->
							<div class="result-disclaimer">
								<p>This score is an estimate only. AI detection technology is experimental and results vary significantly across different tools and text samples. Do not use this result as definitive evidence.</p>
							</div>
						</div>
					</div>
				{:else}
					<!-- Input View -->
					<div class="input-view">
						<div class="panel-header">
							<h2 class="panel-title">Enter Text to Analyze</h2>
						</div>
						
						<TextArea
							id="detector-input"
							bind:value={inputText}
							placeholder="Paste the text you want to analyze here... (minimum {MIN_WORDS} words for accurate analysis)"
							maxWords={MAX_WORDS}
							minWords={MIN_WORDS}
							disabled={isLoading}
							rows={12}
							on:wordCountChange={handleWordCountChange}
						/>
						
						{#if isLoading}
							<div class="loading-section">
								<LoadingState message="Analyzing your text..." />
							</div>
						{:else if error}
							<div class="error-section">
								<ErrorState 
									message={error} 
									retryable={true}
									variant="banner"
									on:retry={handleRetry}
								/>
							</div>
						{:else}
							<div class="input-actions">
								<button 
									class="btn btn-primary btn-lg submit-btn"
									disabled={!canSubmit}
									on:click={handleSubmit}
								>
									Analyze Text
								</button>
								
								{#if isOverLimit}
									<p class="input-hint error">Text exceeds {MAX_WORDS} word limit.</p>
								{:else if wordCount > 0 && wordCount < MIN_WORDS}
									<p class="input-hint warning">Minimum {MIN_WORDS} words required for accurate analysis.</p>
								{/if}
							</div>
						{/if}
					</div>
				{/if}
				
					<!-- Privacy Note -->
					<div class="privacy-note">
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
							<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
						</svg>
						<span>Processing happens server-side. Your text is not stored.</span>
					</div>
				</div>
			</div>
		</section>
	{/if}
</div>

<style>
	.detector-page {
		min-height: calc(100vh - 52px - 300px);
		padding-bottom: var(--space-16);
		width: 100%;
		max-width: 100vw;
		overflow-x: hidden;
	}
	
	/* Auth Gate */
	.auth-gate-section {
		padding: var(--space-8) 0;
	}
	
	.auth-gate-section .container {
		max-width: 500px;
	}
	
	.auth-gate {
		padding: var(--space-10);
		text-align: center;
	}
	
	.auth-icon {
		display: flex;
		justify-content: center;
		margin-bottom: var(--space-6);
		color: var(--color-accent);
	}
	
	.auth-icon.verification {
		color: var(--color-warning);
	}
	
	.auth-gate h2 {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-3);
	}
	
	.auth-gate > p {
		font-size: var(--font-size-base);
		color: var(--color-text-secondary);
		margin-bottom: var(--space-6);
	}
	
	.auth-actions {
		display: flex;
		gap: var(--space-3);
		justify-content: center;
		flex-wrap: wrap;
		margin-bottom: var(--space-4);
	}
	
	.auth-note {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	/* Disclaimer Banner - Prominent and always visible */
	.disclaimer-banner {
		background: rgba(255, 159, 10, 0.08);
		border-bottom: 1px solid rgba(255, 159, 10, 0.2);
		padding: var(--space-3) 0;
	}
	
	.disclaimer-content {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
	}
	
	.disclaimer-icon {
		flex-shrink: 0;
		color: var(--color-warning);
		margin-top: 2px;
	}
	
	.disclaimer-text {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		line-height: var(--line-height-relaxed);
		margin: 0;
	}
	
	/* Page Header */
	.page-header {
		padding: var(--space-12) 0 var(--space-6);
		text-align: center;
	}
	
	.page-header h1 {
		font-size: var(--font-size-4xl);
		font-weight: var(--font-weight-bold);
		margin-bottom: var(--space-3);
	}
	
	.page-description {
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
		max-width: 600px;
		margin: 0 auto;
	}
	
	/* Usage Section */
	.usage-section {
		padding-bottom: var(--space-6);
	}
	
	.usage-section .container {
		max-width: 800px;
	}
	
	/* Workspace */
	.workspace-section .container {
		max-width: 800px;
	}
	
	.workspace {
		padding: var(--space-8);
		min-height: 450px;
	}
	
	/* Input View */
	.input-view {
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
		color: var(--color-text-primary);
		margin: 0;
	}
	
	.input-actions {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
		margin-top: var(--space-2);
	}
	
	.submit-btn {
		min-width: 180px;
	}
	
	.input-hint {
		font-size: var(--font-size-sm);
		margin: 0;
		text-align: center;
	}
	
	.input-hint.error {
		color: var(--color-error);
	}
	
	.input-hint.warning {
		color: var(--color-warning);
	}
	
	.loading-section {
		margin-top: var(--space-4);
		min-height: 200px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: linear-gradient(135deg, var(--color-bg-tertiary) 0%, rgba(0, 0, 0, 0.02) 100%);
		border-radius: var(--radius-xl);
		border: 1px dashed rgba(0, 0, 0, 0.08);
	}
	
	.error-section {
		margin-top: var(--space-4);
	}
	
	/* Results View */
	.results-view {
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		animation: fadeInUp 0.4s ease-out;
	}
	
	@keyframes fadeInUp {
		from {
			opacity: 0;
			transform: translateY(12px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	
	.results-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	
	.results-title {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		margin: 0;
	}
	
	.btn-reset {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-family);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-accent);
		background: var(--color-accent-light);
		border: none;
		border-radius: var(--radius-full);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.btn-reset:hover {
		background: rgba(0, 113, 227, 0.15);
	}
	
	.results-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-8);
	}
	
	.gauge-section {
		padding: var(--space-8) 0;
	}
	
	.result-disclaimer {
		max-width: 500px;
		padding: var(--space-4);
		background: rgba(0, 0, 0, 0.03);
		border-radius: var(--radius-lg);
		text-align: center;
	}
	
	.result-disclaimer p {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		line-height: var(--line-height-relaxed);
		margin: 0;
	}
	
	/* Privacy Note */
	.privacy-note {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		margin-top: var(--space-6);
		padding-top: var(--space-4);
		border-top: 1px solid rgba(0, 0, 0, 0.06);
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	/* Responsive */
	@media (max-width: 768px) {
		.page-header {
			padding: var(--space-8) 0 var(--space-4);
		}
		
		.page-header h1 {
			font-size: var(--font-size-3xl);
		}
		
		.page-description {
			font-size: var(--font-size-base);
		}
		
		.workspace {
			padding: var(--space-5);
			min-height: 400px;
		}
		
		.results-header {
			flex-direction: column;
			gap: var(--space-4);
			align-items: flex-start;
		}
		
		.disclaimer-content {
			flex-direction: column;
			align-items: center;
			text-align: center;
		}
		
		.submit-btn {
			width: 100%;
			min-height: 48px;
		}
		
		.input-actions {
			width: 100%;
		}
		
		.gauge-section {
			padding: var(--space-4) 0;
		}
	}
	
	@media (max-width: 480px) {
		.page-header {
			padding: var(--space-6) 0 var(--space-3);
		}
		
		.page-header h1 {
			font-size: var(--font-size-2xl);
		}
		
		.auth-gate {
			padding: var(--space-6);
		}
		
		.auth-actions {
			flex-direction: column;
		}
		
		.auth-actions .btn {
			width: 100%;
		}
		
		.disclaimer-banner {
			padding: var(--space-2) 0;
		}
		
		.disclaimer-text {
			font-size: var(--font-size-xs);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.workspace {
			padding: var(--space-4);
			border-radius: var(--radius-xl);
			width: 100%;
			max-width: 100%;
			box-sizing: border-box;
		}
		
		.result-disclaimer {
			padding: var(--space-3);
		}
		
		.result-disclaimer p {
			font-size: var(--font-size-xs);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.btn-reset {
			width: 100%;
			justify-content: center;
		}
		
		.loading-section {
			min-height: 160px;
		}
		
		.page-description {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
	}
</style>
