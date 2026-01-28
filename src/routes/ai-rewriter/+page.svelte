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
	const MAX_WORDS = 500;
	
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
				throw new Error(result.error || 'Failed to rewrite text. Please try again.');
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
	
	<!-- Auth Gate: Show login/verification prompt if not authorized -->
	{#if !canUseTool}
		<section class="auth-gate-section">
			<div class="container">
				<div class="auth-gate glass-card-static glass-card-blue">
					{#if !isLoggedIn}
						<!-- Not logged in -->
						<div class="auth-icon">
							<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
								<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
								<polyline points="10 17 15 12 10 7"></polyline>
								<line x1="15" y1="12" x2="3" y2="12"></line>
							</svg>
						</div>
						<h2>Sign in to use the AI Rewriter</h2>
						<p>Create a free account to transform your AI-generated text into natural, human-like content.</p>
						<div class="auth-actions">
							<a href="/auth/login?next=/ai-rewriter" class="btn btn-primary btn-lg">Sign In</a>
							<a href="/auth/register?next=/ai-rewriter" class="btn btn-secondary btn-lg">Create Account</a>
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
						<p>Please check your inbox and click the verification link to use the AI rewriter.</p>
						<div class="auth-actions">
							<a href="/auth/verify?next=/ai-rewriter" class="btn btn-primary btn-lg">Verify Email</a>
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
				<div class="workspace glass-card-static glass-card-blue">
				<!-- Input/Output Grid -->
				<div class="workspace-grid" class:has-result={hasResult}>
					<!-- Input Panel -->
					<div class="panel input-panel">
						<div class="panel-header">
							<h2 class="panel-title">Original Text</h2>
							{#if hasResult}
								<button class="btn-reset" on:click={handleReset}>
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<polyline points="1 4 1 10 7 10"></polyline>
										<path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
									</svg>
									New
								</button>
							{/if}
						</div>
						
						<TextArea
							id="input-text"
							bind:value={inputText}
							placeholder="Paste your AI-generated text here... (minimum {MIN_WORDS} words)"
							maxWords={MAX_WORDS}
							minWords={MIN_WORDS}
							disabled={isLoading}
							rows={10}
							on:wordCountChange={handleWordCountChange}
						/>
						
						{#if !hasResult}
							<div class="input-actions">
								<button 
									class="btn btn-primary btn-lg submit-btn"
									disabled={!canSubmit}
									on:click={handleSubmit}
								>
									{#if isLoading}
										<span class="btn-spinner"></span>
										Rewriting...
									{:else}
										Rewrite Text
									{/if}
								</button>
								
								{#if isOverLimit}
									<p class="input-hint error">Text exceeds {MAX_WORDS} word limit.</p>
								{:else if wordCount > 0 && wordCount < MIN_WORDS}
									<p class="input-hint warning">Minimum {MIN_WORDS} words required.</p>
								{/if}
							</div>
						{/if}
					</div>
					
					<!-- Output Panel -->
					{#if hasResult || isLoading}
						<div class="panel output-panel">
							<div class="panel-header">
								<h2 class="panel-title">Rewritten Text</h2>
								{#if hasResult && !isLoading}
									<div class="output-actions">
										<button 
											class="btn-action" 
											on:click={handleCopy}
											title="Copy to clipboard"
										>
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
												Copy
											{/if}
										</button>
										<button 
											class="btn-action" 
											on:click={handleDownload}
											title="Download as .txt"
										>
											<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
												<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
												<polyline points="7 10 12 15 17 10"></polyline>
												<line x1="12" y1="15" x2="12" y2="3"></line>
											</svg>
											Download
										</button>
									</div>
								{/if}
							</div>
							
							{#if isLoading}
								<div class="output-loading">
									<LoadingState message="Rewriting your text..." variant="skeleton" lines={5} />
								</div>
							{:else if error}
								<ErrorState 
									message={error} 
									retryable={true}
									on:retry={handleRetry}
								/>
							{:else}
								<div class="output-content">
									<TextArea
										id="output-text"
										value={outputText}
										readonly
										rows={10}
										placeholder=""
									/>
								</div>
							{/if}
						</div>
					{/if}
				</div>
				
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
	.rewriter-page {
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
	
	@media (max-width: 480px) {
		.auth-gate {
			padding: var(--space-6);
		}
		
		.auth-actions {
			flex-direction: column;
		}
		
		.auth-actions .btn {
			width: 100%;
		}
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
		max-width: 1100px;
	}
	
	.workspace {
		padding: var(--space-6);
		min-height: 450px;
	}
	
	.workspace-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-6);
		min-height: 350px;
	}
	
	.workspace-grid.has-result {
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
	
	/* Input Actions */
	.input-actions {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-3);
	}
	
	.submit-btn {
		min-width: 160px;
	}
	
	.input-hint {
		font-size: var(--font-size-sm);
		margin: 0;
	}
	
	.input-hint.error {
		color: var(--color-error);
	}
	
	.input-hint.warning {
		color: var(--color-warning);
	}
	
	/* Output Actions */
	.output-actions {
		display: flex;
		gap: var(--space-2);
	}
	
	.btn-action {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		padding: var(--space-2) var(--space-3);
		font-family: var(--font-family);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
		background: transparent;
		border: 1px solid rgba(0, 0, 0, 0.1);
		border-radius: var(--radius-md);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.btn-action:hover {
		background: rgba(0, 0, 0, 0.04);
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
	
	/* Output Loading */
	.output-loading {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 280px;
		background: linear-gradient(135deg, var(--color-bg-tertiary) 0%, rgba(0, 0, 0, 0.02) 100%);
		border-radius: var(--radius-xl);
		border: 1px dashed rgba(0, 0, 0, 0.08);
	}
	
	.output-content {
		flex: 1;
		min-height: 280px;
		animation: fadeIn 0.3s ease-out;
	}
	
	@keyframes fadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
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
	@media (max-width: 900px) {
		.workspace-grid.has-result {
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
		
		.workspace-grid {
			min-height: 300px;
		}
		
		.panel-header {
			flex-wrap: wrap;
			gap: var(--space-2);
		}
		
		.output-actions {
			width: 100%;
			justify-content: flex-end;
		}
		
		.submit-btn {
			width: 100%;
			min-height: 48px;
		}
		
		.input-actions {
			align-items: stretch;
		}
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
		
		.workspace-grid {
			width: 100%;
			max-width: 100%;
		}
		
		.panel-title {
			font-size: var(--font-size-sm);
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
		
		.btn-action {
			padding: var(--space-2);
		}
		
		.output-loading,
		.output-content {
			min-height: 220px;
		}
		
		.page-description {
			word-wrap: break-word;
			overflow-wrap: break-word;
		}
	}
</style>
