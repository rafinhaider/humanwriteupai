<script lang="ts">
	import type { PageData } from './$types';
	import { TextArea, UsageMeter, LoadingState, ErrorState } from '$lib/components';
	import { onMount } from 'svelte';
	
	export let data: PageData;
	
	// SEO data from server
	const seo = data.seo;
	
	// Access control from server
	const { isLoggedIn, isVerified, canUseTool } = data;
	
	// State
	let inputText = '';
	let outputText = '';
	let wordCount = 0;
	let isLoading = false;
	let error: string | null = null;
	let hasResult = false;
	let copySuccess = false;
	
	// Usage state (only loaded if user can use tool)
	let usageLoading = canUseTool;
	let usage = { used: 0, limit: 500, period: 'monthly' as const };
	
	// Settings
	const MIN_WORDS = 3;
	const MAX_WORDS = 3000;
	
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
				error = 'Please sign in to use the rewriter. <a href="/auth/login?next=/ai-rewriter" class="error-link">Sign in</a> or <a href="/auth/register?next=/ai-rewriter" class="error-link">create an account</a>.';
			} else {
				error = 'Please verify your email to use the rewriter. <a href="/auth/verify?next=/ai-rewriter" class="error-link">Verify email</a>.';
			}
			return;
		}
		
		isLoading = true;
		error = null;
		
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
						error = 'Please verify your email to use the rewriter. <a href="/auth/verify?next=/ai-rewriter" class="error-link">Verify email</a>.';
					} else {
						error = 'Please sign in to use the rewriter. <a href="/auth/login?next=/ai-rewriter" class="error-link">Sign in</a> or <a href="/auth/register?next=/ai-rewriter" class="error-link">create an account</a>.';
					}
				} else {
					throw new Error(result.error || 'Failed to rewrite text. Please try again.');
				}
				return;
			}
			
			outputText = result.text;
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
	
	async function handleCopy() {
		if (!outputText) return;
		
		try {
			await navigator.clipboard.writeText(outputText);
			copySuccess = true;
			setTimeout(() => {
				copySuccess = false;
			}, 2000);
		} catch {
			error = 'Failed to copy to clipboard.';
		}
	}
	
	function handleDownload() {
		if (!outputText) return;
		
		const blob = new Blob([outputText], { type: 'text/plain' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'rewritten-text.txt';
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}
	
	function handleReset() {
		inputText = '';
		outputText = '';
		wordCount = 0;
		hasResult = false;
		error = null;
	}
	
	function handleRetry() {
		error = null;
		handleSubmit();
	}
</script>

<svelte:head>
	<title>AI Text Rewriter - Transform AI Text to Human | HumanWriteup</title>
	<meta name="description" content="Transform AI-generated content into natural, human-like text. Our secure AI text rewriter preserves your meaning while making text sound authentic." />
	<link rel="canonical" href="https://humanwriteup.com/ai-rewriter" />
	
	<!-- Open Graph -->
	<meta property="og:title" content="AI Text Rewriter - Transform AI Text to Human" />
	<meta property="og:description" content="Transform AI-generated content into natural, human-like text with our secure rewriter tool." />
	<meta property="og:url" content="https://humanwriteup.com/ai-rewriter" />
	<meta property="og:type" content="website" />
</svelte:head>

<div class="rewriter-page">
	<!-- Page Header -->
	<section class="page-header">
		<div class="container">
			<h1>AI Text Rewriter</h1>
			<p class="page-description">Transform AI-generated content into natural, human-like text while preserving your original meaning.</p>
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
				<div class="workspace glass-card-static glass-card-blue">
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
								id="input-text"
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
									class="btn btn-humanize"
									disabled={!canSubmit}
									on:click={handleSubmit}
								>
									{#if isLoading}
										<span class="btn-spinner"></span>
										Rewriting...
									{:else}
										<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
											<path d="M12 2v20M2 12h20"></path>
										</svg>
										Humanize
									{/if}
								</button>
							</div>
						</div>
						
						{#if isLoading}
							<div class="loading-overlay">
								<LoadingState message="Rewriting your text..." />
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
					<div class="result-view has-rewrite">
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
								{#if hasResult && !isLoading}
									<div class="result-status">
										<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
											<polyline points="20 6 9 17 4 12"></polyline>
										</svg>
										100% human written
									</div>
								{/if}
							</div>
							
							{#if isLoading}
								<div class="result-loading">
									<LoadingState message="Rewriting your text..." variant="skeleton" lines={5} />
								</div>
							{:else if error}
								<div class="error-message-html" role="alert">
									{@html error}
								</div>
							{:else if outputText}
								<div class="result-content">
									<TextArea
										id="output-text"
										value={outputText}
										readonly
										rows={10}
									/>
								</div>
								<div class="result-footer">
									<div class="result-word-count">{countWords(outputText)} words</div>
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
	.rewriter-page {
		min-height: calc(100vh - 52px - 300px);
		padding-bottom: var(--space-16);
		width: 100%;
		max-width: 100vw;
		overflow-x: hidden;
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
	
	.result-view.has-rewrite {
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
	
	.btn-reset {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		padding: var(--space-1) var(--space-2);
		font-family: var(--font-family);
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
	
	/* Button spinner */
	.btn-spinner {
		width: 16px;
		height: 16px;
		border: 2px solid rgba(255, 255, 255, 0.3);
		border-top-color: white;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
		margin-right: var(--space-2);
	}
	
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	
	/* Responsive */
	@media (max-width: 1024px) {
		.result-view.has-rewrite {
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
		
		.btn-humanize {
			width: 100%;
			justify-content: center;
		}
		
		.panel-header {
			flex-wrap: wrap;
			gap: var(--space-2);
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
	
	@media (max-width: 480px) {
		.page-header {
			padding: var(--space-6) 0 var(--space-3);
		}
		
		.page-header h1 {
			font-size: var(--font-size-2xl);
		}
		
		.workspace {
			padding: var(--space-3);
			border-radius: var(--radius-xl);
			width: 100%;
			max-width: 100%;
			box-sizing: border-box;
		}
		
		.panel-title {
			font-size: var(--font-size-sm);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.result-loading,
		.result-content {
			min-height: 220px;
		}
		
		.page-description {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
	}
</style>
