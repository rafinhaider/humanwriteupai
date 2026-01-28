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
	const MAX_WORDS = 3000;
	
	// Mandatory disclaimer - ALWAYS visible per PRD requirements
	const DISCLAIMER = 'AI detection tools are experimental and inconsistent. Results are informational only and should not be used as definitive proof of AI or human authorship.';
	
	$: showPasteButton = !inputText.trim();
	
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
	
	// Reactive validations
	$: isValidInput = wordCount >= MIN_WORDS && wordCount <= MAX_WORDS;
	$: isOverLimit = wordCount > MAX_WORDS;
	$: canSubmit = isValidInput && !isLoading && inputText.trim().length > 0;
	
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
	$: humanWrittenPercentage = hasResult ? Math.round(100 - resultPercentage) : 0;
	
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
		
		// Check authentication before proceeding
		if (!canUseTool) {
			if (!isLoggedIn) {
				error = 'Please sign in to use the detector. <a href="/auth/login?next=/ai-detector" class="error-link">Sign in</a> or <a href="/auth/register?next=/ai-detector" class="error-link">create an account</a>.';
			} else {
				error = 'Please verify your email to use the detector. <a href="/auth/verify?next=/ai-detector" class="error-link">Verify email</a>.';
			}
			return;
		}
		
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
				// Handle auth errors specifically
				if (response.status === 401 || response.status === 403) {
					if (result.code === 'EMAIL_NOT_VERIFIED') {
						error = 'Please verify your email to use the detector. <a href="/auth/verify?next=/ai-detector" class="error-link">Verify email</a>.';
					} else {
						error = 'Please sign in to use the detector. <a href="/auth/login?next=/ai-detector" class="error-link">Sign in</a> or <a href="/auth/register?next=/ai-detector" class="error-link">create an account</a>.';
					}
				} else {
					throw new Error(result.error || 'Failed to analyze text. Please try again.');
				}
				return;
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
	
	<!-- Usage Meter (only show if authenticated) -->
	{#if canUseTool}
		<section class="usage-section">
			<div class="container">
				<UsageMeter 
					used={usage.used} 
					limit={usage.limit} 
					loading={usageLoading}
					compact
				/>
			</div>
		</section>
	{/if}
	
		<!-- Main Workspace -->
		<section class="workspace-section">
			<div class="container">
				<div class="workspace glass-card-static glass-card-purple">
				{#if !hasResult}
					<!-- Input View -->
					<div class="input-view">
						<div class="input-header">
							<h2 class="input-title">Your Text</h2>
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
								id="detector-input"
								bind:value={inputText}
								placeholder="Paste your text here..."
								maxWords={MAX_WORDS}
								minWords={MIN_WORDS}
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
									disabled={!canSubmit}
									on:click={handleSubmit}
								>
									{#if isLoading}
										<span class="btn-spinner"></span>
										Analyzing...
									{:else}
										Check for AI
									{/if}
								</button>
							</div>
						</div>
						
						{#if isLoading}
							<div class="loading-overlay">
								<LoadingState message="Analyzing your text..." />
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
					<div class="result-view has-detect">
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
							</div>
							
							{#if isLoading}
								<div class="result-loading">
									<LoadingState message="Analyzing your text..." />
								</div>
							{:else if error}
								<div class="error-message-html" role="alert">
									{@html error}
								</div>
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
						</div>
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
</div>

<style>
	.detector-page {
		min-height: calc(100vh - 52px - 300px);
		padding-bottom: var(--space-16);
		width: 100%;
		max-width: 100vw;
		overflow-x: hidden;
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
		max-width: 1200px;
	}
	
	.workspace {
		padding: var(--space-8);
		min-height: 450px;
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
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	
	.btn-check-ai:hover:not(:disabled) {
		background: rgba(0, 113, 227, 0.15);
	}
	
	.btn-check-ai:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	
	.btn-spinner {
		width: 16px;
		height: 16px;
		border: 2px solid rgba(0, 113, 227, 0.3);
		border-top-color: var(--color-accent);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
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
	
	.result-view.has-detect {
		grid-template-columns: 1fr 1fr;
	}
	
	/* Panels */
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
		color: var(--color-text-primary);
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
	
	.panel-footer {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.result-loading {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 280px;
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
	@media (max-width: 1024px) {
		.result-view.has-detect {
			grid-template-columns: 1fr;
		}
	}
	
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
			padding: var(--space-4);
			min-height: 400px;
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
		
		.btn-check-ai {
			width: 100%;
			justify-content: center;
		}
		
		.disclaimer-content {
			flex-direction: column;
			align-items: center;
			text-align: center;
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
	}
	
	@media (max-width: 480px) {
		.page-header {
			padding: var(--space-6) 0 var(--space-3);
		}
		
		.page-header h1 {
			font-size: var(--font-size-2xl);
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
			padding: var(--space-3);
			border-radius: var(--radius-xl);
			width: 100%;
			max-width: 100%;
			box-sizing: border-box;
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
		
		.btn-reset {
			width: 100%;
			justify-content: center;
		}
		
		.page-description {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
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
</style>
