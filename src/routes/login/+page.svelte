<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';
	
	export let data: PageData;
	export let form: ActionData;
	
	// Toggle between login and register
	let isRegister = form?.isRegister || false;
	let isSubmitting = false;
	let isGoogleLoading = false;
	
	// Form values (for maintaining state on error)
	let email = form?.email || '';
	
	// Get error from form or URL params (OAuth errors come via URL)
	$: error = form?.error || data.oauthError;
	
	// Build Google OAuth URL with redirect
	$: googleAuthUrl = `/api/auth/google?redirect=${encodeURIComponent(data.redirect)}`;
	
	function toggleMode() {
		isRegister = !isRegister;
	}
	
	function handleGoogleClick() {
		isGoogleLoading = true;
		// Browser will navigate, but show loading state
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	<title>{isRegister ? 'Create Account' : 'Sign In'} | HumanWriteup</title>
</svelte:head>

<div class="login-page">
	<div class="login-container">
		<div class="login-card glass-card-static">
			<!-- Logo / Brand -->
			<div class="login-header">
				<a href="/" class="brand-link">HumanWriteup</a>
				<h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
				<p class="login-subtitle">
					{#if isRegister}
						Start transforming your AI-generated content today.
					{:else}
						Sign in to continue to your dashboard.
					{/if}
				</p>
			</div>
			
		<!-- Error Message -->
		{#if error}
			<div class="error-banner">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="12" cy="12" r="10"></circle>
					<line x1="12" y1="8" x2="12" y2="12"></line>
					<line x1="12" y1="16" x2="12.01" y2="16"></line>
				</svg>
				<span>{error}</span>
			</div>
		{/if}
			
			<!-- Login Form -->
			{#if !isRegister}
				<form 
					method="POST" 
					action="?/login" 
					class="login-form"
					use:enhance={() => {
						isSubmitting = true;
						return async ({ update }) => {
							isSubmitting = false;
							await update();
						};
					}}
				>
					<div class="form-group">
						<label for="email" class="form-label">Email</label>
						<input 
							type="email" 
							id="email" 
							name="email" 
							class="input" 
							placeholder="you@example.com"
							bind:value={email}
							required
							autocomplete="email"
						/>
					</div>
					
					<div class="form-group">
						<label for="password" class="form-label">Password</label>
						<input 
							type="password" 
							id="password" 
							name="password" 
							class="input" 
							placeholder="Enter your password"
							required
							autocomplete="current-password"
							minlength="8"
						/>
					</div>
					
					<button type="submit" class="btn btn-primary btn-lg btn-full" disabled={isSubmitting}>
						{#if isSubmitting}
							<span class="spinner"></span>
							Signing in...
						{:else}
							Sign In
						{/if}
					</button>
				</form>
			{:else}
				<!-- Register Form -->
				<form 
					method="POST" 
					action="?/register" 
					class="login-form"
					use:enhance={() => {
						isSubmitting = true;
						return async ({ update }) => {
							isSubmitting = false;
							await update();
						};
					}}
				>
					<div class="form-group">
						<label for="email" class="form-label">Email</label>
						<input 
							type="email" 
							id="email" 
							name="email" 
							class="input" 
							placeholder="you@example.com"
							bind:value={email}
							required
							autocomplete="email"
						/>
					</div>
					
					<div class="form-group">
						<label for="password" class="form-label">Password</label>
						<input 
							type="password" 
							id="password" 
							name="password" 
							class="input" 
							placeholder="Create a password (min. 8 characters)"
							required
							autocomplete="new-password"
							minlength="8"
						/>
					</div>
					
					<div class="form-group">
						<label for="confirmPassword" class="form-label">Confirm Password</label>
						<input 
							type="password" 
							id="confirmPassword" 
							name="confirmPassword" 
							class="input" 
							placeholder="Confirm your password"
							required
							autocomplete="new-password"
							minlength="8"
						/>
					</div>
					
					<button type="submit" class="btn btn-primary btn-lg btn-full" disabled={isSubmitting}>
						{#if isSubmitting}
							<span class="spinner"></span>
							Creating account...
						{:else}
							Create Account
						{/if}
					</button>
				</form>
			{/if}
			
		<!-- Divider -->
		<div class="divider">
			<span>or</span>
		</div>
		
		<!-- Google Sign In -->
		{#if data.googleEnabled}
			<a 
				href={googleAuthUrl} 
				class="btn btn-secondary btn-lg btn-full btn-google"
				class:loading={isGoogleLoading}
				on:click={handleGoogleClick}
			>
				{#if isGoogleLoading}
					<span class="spinner spinner-dark"></span>
					Connecting...
				{:else}
					<svg width="18" height="18" viewBox="0 0 24 24">
						<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
						<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
						<path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
						<path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
					</svg>
					Continue with Google
				{/if}
			</a>
		{:else}
			<button type="button" class="btn btn-secondary btn-lg btn-full btn-google" disabled>
				<svg width="18" height="18" viewBox="0 0 24 24">
					<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
					<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
					<path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
					<path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
				</svg>
				Continue with Google
				<span class="coming-soon-badge">Not configured</span>
			</button>
		{/if}
			
			<!-- Toggle Login/Register -->
			<div class="login-footer">
				{#if isRegister}
					<p>Already have an account? <button type="button" class="link-btn" on:click={toggleMode}>Sign in</button></p>
				{:else}
					<p>Don't have an account? <button type="button" class="link-btn" on:click={toggleMode}>Create one</button></p>
				{/if}
			</div>
		</div>
		
		<!-- Features Hint -->
		<div class="features-hint">
			<div class="feature-item">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="20 6 9 17 4 12"></polyline>
				</svg>
				<span>500 free words daily</span>
			</div>
			<div class="feature-item">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="20 6 9 17 4 12"></polyline>
				</svg>
				<span>AI text rewriting</span>
			</div>
			<div class="feature-item">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="20 6 9 17 4 12"></polyline>
				</svg>
				<span>AI detection</span>
			</div>
		</div>
	</div>
</div>

<style>
	.login-page {
		min-height: calc(100vh - 52px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-8) var(--space-4);
		background: var(--gradient-hero);
	}
	
	.login-container {
		width: 100%;
		max-width: 440px;
	}
	
	.login-card {
		padding: var(--space-10);
	}
	
	.login-header {
		text-align: center;
		margin-bottom: var(--space-8);
	}
	
	.brand-link {
		display: inline-block;
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		text-decoration: none;
		margin-bottom: var(--space-6);
	}
	
	.login-header h1 {
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-2);
	}
	
	.login-subtitle {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	.error-banner {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: rgba(255, 69, 58, 0.1);
		border: 1px solid rgba(255, 69, 58, 0.2);
		border-radius: var(--radius-lg);
		color: var(--color-error);
		font-size: var(--font-size-sm);
		margin-bottom: var(--space-6);
	}
	
	.login-form {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}
	
	.form-group {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	
	.form-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
	}
	
	.btn-full {
		width: 100%;
	}
	
	.divider {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		margin: var(--space-6) 0;
	}
	
	.divider::before,
	.divider::after {
		content: '';
		flex: 1;
		height: 1px;
		background: rgba(0, 0, 0, 0.08);
	}
	
	.divider span {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.btn-google {
		position: relative;
	}
	
	.btn-google:disabled {
		opacity: 0.7;
		cursor: not-allowed;
	}
	
	.btn-google.loading {
		pointer-events: none;
		opacity: 0.8;
	}
	
	.coming-soon-badge {
		position: absolute;
		right: var(--space-4);
		padding: var(--space-1) var(--space-2);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		background: rgba(0, 0, 0, 0.06);
		border-radius: var(--radius-full);
		color: var(--color-text-tertiary);
	}
	
	.spinner-dark {
		border-color: rgba(0, 0, 0, 0.15);
		border-top-color: var(--color-text-primary);
	}
	
	.login-footer {
		text-align: center;
		margin-top: var(--space-6);
	}
	
	.login-footer p {
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		margin: 0;
	}
	
	.link-btn {
		background: none;
		border: none;
		padding: 0;
		font-family: inherit;
		font-size: inherit;
		color: var(--color-accent);
		cursor: pointer;
		transition: color var(--transition-fast);
	}
	
	.link-btn:hover {
		color: var(--color-accent-hover);
		text-decoration: underline;
	}
	
	.features-hint {
		display: flex;
		justify-content: center;
		flex-wrap: wrap;
		gap: var(--space-6);
		margin-top: var(--space-8);
		padding: 0 var(--space-4);
	}
	
	.feature-item {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.feature-item svg {
		color: var(--color-success);
	}
	
	/* Spinner */
	.spinner {
		width: 18px;
		height: 18px;
		border: 2px solid rgba(255, 255, 255, 0.3);
		border-top-color: white;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	
	/* Responsive */
	@media (max-width: 480px) {
		.login-card {
			padding: var(--space-6);
		}
		
		.features-hint {
			flex-direction: column;
			align-items: center;
			gap: var(--space-3);
		}
	}
</style>
