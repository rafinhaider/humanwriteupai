<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';
	
	export let data: PageData;
	export let form: ActionData;
	
	let isResending = false;
	let cooldownSeconds = 0;
	let cooldownInterval: ReturnType<typeof setInterval> | null = null;
	
	// Start cooldown timer on successful resend
	$: if (form?.success) {
		cooldownSeconds = 60;
		if (cooldownInterval) clearInterval(cooldownInterval);
		cooldownInterval = setInterval(() => {
			cooldownSeconds--;
			if (cooldownSeconds <= 0 && cooldownInterval) {
				clearInterval(cooldownInterval);
				cooldownInterval = null;
			}
		}, 1000);
	}
	
	// Parse cooldown from error message if rate limited
	$: if (form?.error?.includes('Please wait')) {
		const match = form.error.match(/(\d+) seconds/);
		if (match) {
			cooldownSeconds = parseInt(match[1], 10);
			if (cooldownInterval) clearInterval(cooldownInterval);
			cooldownInterval = setInterval(() => {
				cooldownSeconds--;
				if (cooldownSeconds <= 0 && cooldownInterval) {
					clearInterval(cooldownInterval);
					cooldownInterval = null;
				}
			}, 1000);
		}
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	<title>Verify Your Email | HumanWriteup</title>
</svelte:head>

<div class="check-email-page">
	<div class="check-email-container">
		<div class="check-email-card glass-card-static">
			<!-- Icon -->
			<div class="icon-container">
				<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
					<rect x="2" y="4" width="20" height="16" rx="2"></rect>
					<path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
				</svg>
			</div>
			
			<!-- Header -->
			<div class="check-email-header">
				<h1>Check your email</h1>
				<p class="subtitle">
					We've sent a verification link to:
				</p>
				<p class="email-address">{data.email}</p>
			</div>
			
			<!-- Success Message -->
			{#if form?.success}
				<div class="success-banner">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<polyline points="20 6 9 17 4 12"></polyline>
					</svg>
					<span>{form.message}</span>
				</div>
			{/if}
			
			<!-- Error Message -->
			{#if form?.error && !form.error.includes('Please wait')}
				<div class="error-banner">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<circle cx="12" cy="12" r="10"></circle>
						<line x1="12" y1="8" x2="12" y2="12"></line>
						<line x1="12" y1="16" x2="12.01" y2="16"></line>
					</svg>
					<span>{form.error}</span>
				</div>
			{/if}
			
			<!-- Instructions -->
			<div class="instructions">
				<p>Click the link in the email to verify your account and unlock all features:</p>
				<ul>
					<li>Access to dashboard and history</li>
					<li>Billing and subscription management</li>
					<li>Higher word limits with paid plans</li>
				</ul>
			</div>
			
			<!-- Note about guest access -->
			<div class="info-banner">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="12" cy="12" r="10"></circle>
					<line x1="12" y1="16" x2="12" y2="12"></line>
					<line x1="12" y1="8" x2="12.01" y2="8"></line>
				</svg>
				<span>You can still use our AI tools with guest limits while unverified.</span>
			</div>
			
			<!-- Actions -->
			<div class="actions">
				<!-- Resend Button -->
				<form 
					method="POST" 
					action="?/resend"
					use:enhance={() => {
						isResending = true;
						return async ({ update }) => {
							isResending = false;
							await update();
						};
					}}
				>
					<button 
						type="submit" 
						class="btn btn-primary btn-lg btn-full"
						disabled={isResending || cooldownSeconds > 0}
					>
						{#if isResending}
							<span class="spinner"></span>
							Sending...
						{:else if cooldownSeconds > 0}
							Resend in {cooldownSeconds}s
						{:else}
							Resend verification email
						{/if}
					</button>
				</form>
				
				<!-- Secondary actions -->
				<div class="secondary-actions">
					<a href="/ai-rewriter" class="link-btn">
						Try AI Rewriter
					</a>
					<span class="separator">or</span>
					<form method="POST" action="?/logout" class="inline-form">
						<button type="submit" class="link-btn">
							Sign out
						</button>
					</form>
				</div>
			</div>
			
			<!-- Troubleshooting -->
			<div class="troubleshooting">
				<p>Didn't receive the email?</p>
				<ul>
					<li>Check your spam or junk folder</li>
					<li>Make sure {data.email} is correct</li>
					<li>Wait a few minutes and try again</li>
				</ul>
			</div>
		</div>
	</div>
</div>

<style>
	.check-email-page {
		min-height: calc(100vh - 52px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-8) var(--space-4);
		background: var(--gradient-hero);
	}
	
	.check-email-container {
		width: 100%;
		max-width: 480px;
	}
	
	.check-email-card {
		padding: var(--space-10);
		text-align: center;
	}
	
	.icon-container {
		display: flex;
		justify-content: center;
		margin-bottom: var(--space-6);
	}
	
	.icon-container svg {
		color: var(--color-accent);
	}
	
	.check-email-header {
		margin-bottom: var(--space-6);
	}
	
	.check-email-header h1 {
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-3);
	}
	
	.subtitle {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	.email-address {
		font-size: var(--font-size-base);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		margin: var(--space-2) 0 0;
	}
	
	.success-banner {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		background: rgba(52, 199, 89, 0.1);
		border: 1px solid rgba(52, 199, 89, 0.2);
		border-radius: var(--radius-lg);
		color: var(--color-success);
		font-size: var(--font-size-sm);
		margin-bottom: var(--space-6);
	}
	
	.error-banner {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		background: rgba(255, 69, 58, 0.1);
		border: 1px solid rgba(255, 69, 58, 0.2);
		border-radius: var(--radius-lg);
		color: var(--color-error);
		font-size: var(--font-size-sm);
		margin-bottom: var(--space-6);
	}
	
	.instructions {
		text-align: left;
		margin-bottom: var(--space-6);
		padding: var(--space-4);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-lg);
	}
	
	.instructions p {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		margin: 0 0 var(--space-3);
	}
	
	.instructions ul {
		margin: 0;
		padding-left: var(--space-5);
	}
	
	.instructions li {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin-bottom: var(--space-1);
	}
	
	.info-banner {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		background: rgba(0, 122, 255, 0.08);
		border: 1px solid rgba(0, 122, 255, 0.15);
		border-radius: var(--radius-lg);
		color: var(--color-text-secondary);
		font-size: var(--font-size-sm);
		margin-bottom: var(--space-6);
	}
	
	.info-banner svg {
		color: var(--color-accent);
		flex-shrink: 0;
	}
	
	.actions {
		margin-bottom: var(--space-6);
	}
	
	.btn-full {
		width: 100%;
	}
	
	.secondary-actions {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-3);
		margin-top: var(--space-4);
	}
	
	.inline-form {
		display: inline;
	}
	
	.link-btn {
		background: none;
		border: none;
		padding: 0;
		font-family: inherit;
		font-size: var(--font-size-sm);
		color: var(--color-accent);
		cursor: pointer;
		transition: color var(--transition-fast);
		text-decoration: none;
	}
	
	.link-btn:hover {
		color: var(--color-accent-hover);
		text-decoration: underline;
	}
	
	.separator {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.troubleshooting {
		text-align: left;
		padding-top: var(--space-6);
		border-top: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.troubleshooting p {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
		margin: 0 0 var(--space-2);
	}
	
	.troubleshooting ul {
		margin: 0;
		padding-left: var(--space-5);
	}
	
	.troubleshooting li {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
		margin-bottom: var(--space-1);
	}
	
	/* Spinner */
	.spinner {
		display: inline-block;
		width: 18px;
		height: 18px;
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
	@media (max-width: 480px) {
		.check-email-card {
			padding: var(--space-6);
		}
		
		.icon-container svg {
			width: 48px;
			height: 48px;
		}
		
		.check-email-header h1 {
			font-size: var(--font-size-xl);
		}
	}
</style>
