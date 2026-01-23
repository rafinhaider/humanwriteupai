<script lang="ts">
	import type { PageData } from './$types';
	
	export let data: PageData;
	
	// Build user display data from server data
	const serverUser = data.user;
	
	// User display data (extend server data with UI-specific fields)
	let user = {
		name: serverUser?.email?.split('@')[0] || 'User',
		email: serverUser?.email || 'user@example.com',
		avatar: null as string | null,
		joinedAt: new Date().toISOString(),
		provider: 'email' as 'email' | 'google'
	};
	
	// Settings state
	let emailNotifications = true;
	let marketingEmails = false;
	
	// Form state
	let isUpdating = false;
	let updateSuccess = false;
	let updateError: string | null = null;
	
	function formatDate(dateStr: string): string {
		return new Date(dateStr).toLocaleDateString('en-US', {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
	}
	
	async function handleUpdateProfile() {
		isUpdating = true;
		updateError = null;
		updateSuccess = false;
		
		// Simulate API call (placeholder)
		await new Promise(resolve => setTimeout(resolve, 1000));
		
		isUpdating = false;
		updateSuccess = true;
		
		setTimeout(() => {
			updateSuccess = false;
		}, 3000);
	}
	
	function handleDeleteAccount() {
		if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
			// Placeholder - would trigger actual deletion
			alert('Account deletion is not yet implemented.');
		}
	}
</script>

<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
	<title>Account Settings | HumanWriteup</title>
</svelte:head>

<div class="account-page">
	<!-- Page Header -->
	<section class="page-header">
		<div class="container">
			<h1>Account Settings</h1>
			<p class="page-description">Manage your profile, preferences, and account security.</p>
		</div>
	</section>
	
	<!-- Main Content -->
	<section class="account-content">
		<div class="container container-narrow">
			<!-- Profile Section -->
			<div class="account-section glass-card-static">
				<div class="section-header">
					<div class="section-icon profile">
						<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
							<circle cx="12" cy="7" r="4"></circle>
						</svg>
					</div>
					<div class="section-title">
						<h2>Profile Information</h2>
						<p>Update your personal details and public profile.</p>
					</div>
				</div>
				
				<div class="profile-form">
					<div class="form-row">
						<div class="avatar-section">
							<div class="avatar-display">
								{#if user.avatar}
									<img src={user.avatar} alt="Profile" class="avatar-image" />
								{:else}
									<div class="avatar-placeholder">
										<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
											<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
											<circle cx="12" cy="7" r="4"></circle>
										</svg>
									</div>
								{/if}
							</div>
							<div class="avatar-info">
								<p class="avatar-name">{user.name}</p>
								<p class="avatar-joined">Member since {formatDate(user.joinedAt)}</p>
							</div>
						</div>
					</div>
					
					<div class="form-row">
						<label class="form-label" for="name">Display Name</label>
						<input 
							type="text" 
							id="name" 
							class="input" 
							bind:value={user.name}
							placeholder="Your name"
						/>
					</div>
					
					<div class="form-row">
						<label class="form-label" for="email">Email Address</label>
						<input 
							type="email" 
							id="email" 
							class="input" 
							value={user.email}
							disabled={user.provider === 'google'}
							placeholder="your@email.com"
						/>
						{#if user.provider === 'google'}
							<p class="form-hint">Email is managed by your Google account.</p>
						{/if}
					</div>
					
					<div class="form-actions">
						<button 
							class="btn btn-primary" 
							on:click={handleUpdateProfile}
							disabled={isUpdating}
						>
							{#if isUpdating}
								<span class="btn-spinner"></span>
								Saving...
							{:else}
								Save Changes
							{/if}
						</button>
						
						{#if updateSuccess}
							<span class="success-message">
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<polyline points="20 6 9 17 4 12"></polyline>
								</svg>
								Changes saved
							</span>
						{/if}
						
						{#if updateError}
							<span class="error-message">{updateError}</span>
						{/if}
					</div>
				</div>
			</div>
			
			<!-- Connected Accounts Section -->
			<div class="account-section glass-card-static">
				<div class="section-header">
					<div class="section-icon connect">
						<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
							<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
						</svg>
					</div>
					<div class="section-title">
						<h2>Connected Accounts</h2>
						<p>Manage your login methods and connected services.</p>
					</div>
				</div>
				
				<div class="connected-accounts">
					<div class="account-item">
						<div class="account-provider">
							<div class="provider-icon google">
								<svg width="20" height="20" viewBox="0 0 24 24">
									<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
									<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
									<path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
									<path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
								</svg>
							</div>
							<div class="provider-info">
								<span class="provider-name">Google</span>
								{#if user.provider === 'google'}
									<span class="provider-status connected">Connected</span>
								{:else}
									<span class="provider-status">Not connected</span>
								{/if}
							</div>
						</div>
						<div class="account-action">
							{#if user.provider === 'google'}
								<span class="primary-badge">Primary</span>
							{:else}
								<button class="btn btn-sm btn-secondary">Connect</button>
							{/if}
						</div>
					</div>
					
					<div class="account-item">
						<div class="account-provider">
							<div class="provider-icon email">
								<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
									<polyline points="22,6 12,13 2,6"></polyline>
								</svg>
							</div>
							<div class="provider-info">
								<span class="provider-name">Email & Password</span>
								{#if user.provider === 'email'}
									<span class="provider-status connected">Connected</span>
								{:else}
									<span class="provider-status">Not set up</span>
								{/if}
							</div>
						</div>
						<div class="account-action">
							{#if user.provider === 'email'}
								<span class="primary-badge">Primary</span>
							{:else}
								<button class="btn btn-sm btn-secondary">Set up</button>
							{/if}
						</div>
					</div>
				</div>
			</div>
			
			<!-- Notification Preferences -->
			<div class="account-section glass-card-static">
				<div class="section-header">
					<div class="section-icon notifications">
						<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
							<path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
						</svg>
					</div>
					<div class="section-title">
						<h2>Notification Preferences</h2>
						<p>Choose how and when you want to be notified.</p>
					</div>
				</div>
				
				<div class="preferences-list">
					<div class="preference-item">
						<div class="preference-info">
							<span class="preference-label">Email Notifications</span>
							<span class="preference-description">Receive emails about your account activity and usage.</span>
						</div>
						<label class="toggle">
							<input type="checkbox" bind:checked={emailNotifications} />
							<span class="toggle-slider"></span>
						</label>
					</div>
					
					<div class="preference-item">
						<div class="preference-info">
							<span class="preference-label">Marketing Emails</span>
							<span class="preference-description">Tips, product updates, and promotional offers.</span>
						</div>
						<label class="toggle">
							<input type="checkbox" bind:checked={marketingEmails} />
							<span class="toggle-slider"></span>
						</label>
					</div>
				</div>
			</div>
			
			<!-- Danger Zone -->
			<div class="account-section danger-zone glass-card-static">
				<div class="section-header">
					<div class="section-icon danger">
						<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
							<line x1="12" y1="9" x2="12" y2="13"></line>
							<line x1="12" y1="17" x2="12.01" y2="17"></line>
						</svg>
					</div>
					<div class="section-title">
						<h2>Danger Zone</h2>
						<p>Irreversible and destructive actions.</p>
					</div>
				</div>
				
				<div class="danger-actions">
					<div class="danger-item">
						<div class="danger-info">
							<span class="danger-label">Delete Account</span>
							<span class="danger-description">Permanently delete your account and all associated data. This action cannot be undone.</span>
						</div>
						<button class="btn btn-danger" on:click={handleDeleteAccount}>
							Delete Account
						</button>
					</div>
				</div>
			</div>
		</div>
	</section>
</div>

<style>
	.account-page {
		min-height: calc(100vh - 52px - 300px);
		padding-bottom: var(--space-16);
	}
	
	/* Page Header */
	.page-header {
		padding: var(--space-12) 0 var(--space-8);
		text-align: center;
		background: var(--gradient-hero);
	}
	
	.page-header h1 {
		font-size: var(--font-size-4xl);
		font-weight: var(--font-weight-bold);
		margin-bottom: var(--space-3);
	}
	
	.page-description {
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
		max-width: 500px;
		margin: 0 auto;
	}
	
	/* Account Content */
	.account-content {
		padding: var(--space-8) 0;
	}
	
	/* Account Sections */
	.account-section {
		padding: var(--space-6);
		margin-bottom: var(--space-6);
	}
	
	.account-section:last-child {
		margin-bottom: 0;
	}
	
	.section-header {
		display: flex;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
		padding-bottom: var(--space-6);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.section-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		border-radius: var(--radius-lg);
		flex-shrink: 0;
	}
	
	.section-icon.profile {
		background: linear-gradient(135deg, rgba(0, 113, 227, 0.15) 0%, rgba(0, 113, 227, 0.05) 100%);
		color: var(--color-accent);
	}
	
	.section-icon.connect {
		background: linear-gradient(135deg, rgba(175, 82, 222, 0.15) 0%, rgba(175, 82, 222, 0.05) 100%);
		color: #af52de;
	}
	
	.section-icon.notifications {
		background: linear-gradient(135deg, rgba(48, 209, 88, 0.15) 0%, rgba(48, 209, 88, 0.05) 100%);
		color: var(--color-success);
	}
	
	.section-icon.danger {
		background: linear-gradient(135deg, rgba(255, 69, 58, 0.15) 0%, rgba(255, 69, 58, 0.05) 100%);
		color: var(--color-error);
	}
	
	.section-title h2 {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-semibold);
		margin-bottom: var(--space-1);
	}
	
	.section-title p {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	/* Profile Form */
	.profile-form {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}
	
	.form-row {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	
	.form-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
	}
	
	.form-hint {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	.avatar-section {
		display: flex;
		align-items: center;
		gap: var(--space-4);
	}
	
	.avatar-display {
		width: 64px;
		height: 64px;
		border-radius: var(--radius-full);
		overflow: hidden;
		flex-shrink: 0;
	}
	
	.avatar-image {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	
	.avatar-placeholder {
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-bg-tertiary);
		color: var(--color-text-tertiary);
	}
	
	.avatar-info {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	
	.avatar-name {
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		margin: 0;
	}
	
	.avatar-joined {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
		margin: 0;
	}
	
	.form-actions {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		padding-top: var(--space-4);
	}
	
	.success-message {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--font-size-sm);
		color: var(--color-success);
	}
	
	.error-message {
		font-size: var(--font-size-sm);
		color: var(--color-error);
	}
	
	/* Connected Accounts */
	.connected-accounts {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	
	.account-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-4);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-lg);
	}
	
	.account-provider {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	
	.provider-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		background: var(--color-bg-secondary);
		border-radius: var(--radius-md);
	}
	
	.provider-icon.email {
		color: var(--color-text-secondary);
	}
	
	.provider-info {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	
	.provider-name {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
	}
	
	.provider-status {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	.provider-status.connected {
		color: var(--color-success);
	}
	
	.primary-badge {
		padding: var(--space-1) var(--space-3);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-medium);
		color: var(--color-accent);
		background: var(--color-accent-light);
		border-radius: var(--radius-full);
	}
	
	/* Preferences */
	.preferences-list {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}
	
	.preference-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		padding: var(--space-4);
		background: var(--color-bg-tertiary);
		border-radius: var(--radius-lg);
	}
	
	.preference-info {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	
	.preference-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
	}
	
	.preference-description {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	/* Toggle Switch */
	.toggle {
		position: relative;
		display: inline-block;
		width: 48px;
		height: 28px;
		flex-shrink: 0;
	}
	
	.toggle input {
		opacity: 0;
		width: 0;
		height: 0;
	}
	
	.toggle-slider {
		position: absolute;
		cursor: pointer;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.1);
		transition: var(--transition-fast);
		border-radius: var(--radius-full);
	}
	
	.toggle-slider::before {
		position: absolute;
		content: "";
		height: 22px;
		width: 22px;
		left: 3px;
		bottom: 3px;
		background-color: white;
		transition: var(--transition-fast);
		border-radius: 50%;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
	}
	
	.toggle input:checked + .toggle-slider {
		background-color: var(--color-accent);
	}
	
	.toggle input:checked + .toggle-slider::before {
		transform: translateX(20px);
	}
	
	.toggle input:focus + .toggle-slider {
		box-shadow: 0 0 0 3px var(--color-accent-light);
	}
	
	/* Danger Zone */
	.danger-zone {
		border-color: rgba(255, 69, 58, 0.2);
	}
	
	.danger-actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}
	
	.danger-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		padding: var(--space-4);
		background: rgba(255, 69, 58, 0.04);
		border: 1px solid rgba(255, 69, 58, 0.1);
		border-radius: var(--radius-lg);
	}
	
	.danger-info {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	
	.danger-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
	}
	
	.danger-description {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	.btn-danger {
		background: var(--color-error);
		color: white;
		flex-shrink: 0;
	}
	
	.btn-danger:hover {
		background: #e63c32;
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
	@media (max-width: 768px) {
		.page-header {
			padding: var(--space-8) 0 var(--space-6);
		}
		
		.page-header h1 {
			font-size: var(--font-size-3xl);
		}
		
		.section-header {
			flex-direction: column;
		}
		
		.account-section {
			padding: var(--space-5);
		}
		
		.preference-item,
		.danger-item {
			flex-direction: column;
			align-items: flex-start;
		}
		
		.toggle {
			align-self: flex-end;
		}
		
		.btn-danger {
			width: 100%;
		}
		
		.account-item {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-3);
		}
		
		.account-action {
			align-self: flex-end;
		}
	}
</style>
