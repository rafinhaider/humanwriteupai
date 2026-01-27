<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';
	
	export let data: PageData;
	export let form: ActionData;
	
	let isSubmitting = false;
	
	// Form values (for maintaining state on error)
	let email = form?.email || '';
	let password = '';
	let confirmPassword = '';
	
	// Password validation state
	let passwordTouched = false;
	$: passwordErrors = validatePasswordClient(password);
	$: passwordsMatch = password === confirmPassword || confirmPassword === '';
	$: isPasswordValid = passwordErrors.length === 0 && password.length > 0;
	$: canSubmit = email && isPasswordValid && password === confirmPassword;
	
	// Get error from form
	$: error = form?.error;
	
	/**
	 * Client-side password validation
	 * Rules: min 8 chars, 1 uppercase, 1 number
	 */
	function validatePasswordClient(pwd: string): string[] {
		if (!pwd) return [];
		
		const errors: string[] = [];
		
		if (pwd.length < 8) {
			errors.push('At least 8 characters');
		}
		if (!/[A-Z]/.test(pwd)) {
			errors.push('One uppercase letter');
		}
		if (!/[0-9]/.test(pwd)) {
			errors.push('One number');
		}
		
		return errors;
	}
	
	function handlePasswordFocus() {
		passwordTouched = true;
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	<title>Create Account | HumanWriteup</title>
</svelte:head>

<div class="login-page">
	<div class="login-container">
		<div class="login-card glass-card-static">
			<!-- Logo / Brand -->
			<div class="login-header">
				<a href="/" class="brand-link">HumanWriteup</a>
				<h1>Create your account</h1>
				<p class="login-subtitle">Start transforming your AI-generated content today.</p>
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
			
			<!-- Register Form -->
			<form 
				method="POST" 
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
						class:input-error={passwordTouched && passwordErrors.length > 0}
						placeholder="Create a password"
						bind:value={password}
						on:focus={handlePasswordFocus}
						required
						autocomplete="new-password"
					/>
					<!-- Password Requirements -->
					{#if passwordTouched || password.length > 0}
						<div class="password-requirements">
							<span class="requirement" class:met={password.length >= 8}>
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									{#if password.length >= 8}
										<polyline points="20 6 9 17 4 12"></polyline>
									{:else}
										<circle cx="12" cy="12" r="10"></circle>
									{/if}
								</svg>
								8+ characters
							</span>
							<span class="requirement" class:met={/[A-Z]/.test(password)}>
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									{#if /[A-Z]/.test(password)}
										<polyline points="20 6 9 17 4 12"></polyline>
									{:else}
										<circle cx="12" cy="12" r="10"></circle>
									{/if}
								</svg>
								1 uppercase
							</span>
							<span class="requirement" class:met={/[0-9]/.test(password)}>
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									{#if /[0-9]/.test(password)}
										<polyline points="20 6 9 17 4 12"></polyline>
									{:else}
										<circle cx="12" cy="12" r="10"></circle>
									{/if}
								</svg>
								1 number
							</span>
						</div>
					{/if}
				</div>
				
				<div class="form-group">
					<label for="confirmPassword" class="form-label">Confirm Password</label>
					<input 
						type="password" 
						id="confirmPassword" 
						name="confirmPassword" 
						class="input" 
						class:input-error={confirmPassword && !passwordsMatch}
						placeholder="Confirm your password"
						bind:value={confirmPassword}
						required
						autocomplete="new-password"
					/>
					{#if confirmPassword && !passwordsMatch}
						<span class="field-error">Passwords do not match</span>
					{/if}
				</div>
				
				<button 
					type="submit" 
					class="btn btn-primary btn-lg btn-full" 
					disabled={isSubmitting || !canSubmit}
				>
					{#if isSubmitting}
						<span class="spinner"></span>
						Creating account...
					{:else}
						Create Account
					{/if}
				</button>
			</form>
			
			<!-- Info about verification -->
			<div class="info-banner">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="12" cy="12" r="10"></circle>
					<line x1="12" y1="16" x2="12" y2="12"></line>
					<line x1="12" y1="8" x2="12.01" y2="8"></line>
				</svg>
				<span>You'll need to verify your email to access all features.</span>
			</div>
			
			<!-- Toggle to Login -->
			<div class="login-footer">
				<p>Already have an account? <a href="/auth/login?next={encodeURIComponent(data.next)}" class="link-btn">Sign in</a></p>
			</div>
		</div>
		
		<!-- Features Hint -->
		<div class="features-hint">
			<div class="feature-item">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<polyline points="20 6 9 17 4 12"></polyline>
				</svg>
				<span>500 free words monthly</span>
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
	
	.info-banner {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: rgba(0, 122, 255, 0.08);
		border: 1px solid rgba(0, 122, 255, 0.15);
		border-radius: var(--radius-lg);
		color: var(--color-text-secondary);
		font-size: var(--font-size-sm);
		margin-top: var(--space-6);
	}
	
	.info-banner svg {
		color: var(--color-accent);
		flex-shrink: 0;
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
	
	.input-error {
		border-color: var(--color-error) !important;
	}
	
	.field-error {
		font-size: var(--font-size-xs);
		color: var(--color-error);
	}
	
	/* Password Requirements */
	.password-requirements {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		margin-top: var(--space-2);
	}
	
	.requirement {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	.requirement.met {
		color: var(--color-success);
	}
	
	.requirement svg {
		flex-shrink: 0;
	}
	
	.btn-full {
		width: 100%;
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
		text-decoration: none;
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
