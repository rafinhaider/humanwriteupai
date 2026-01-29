<script lang="ts">
	import '../app.css';
	import type { LayoutData } from './$types';
	
	export let data: LayoutData;
	
	// Get current path for active nav highlighting
	import { page } from '$app/stores';
	
	// User menu state
	let showUserMenu = false;
	
	function toggleUserMenu() {
		showUserMenu = !showUserMenu;
	}
	
	function closeUserMenu() {
		showUserMenu = false;
	}
</script>

<svelte:window on:click={closeUserMenu} />

<!-- Navigation -->
<nav class="nav">
	<div class="container nav-inner">
		<a href="/" class="nav-brand">
			<svg class="brand-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
				<polyline points="14 2 14 8 20 8"></polyline>
				<line x1="16" y1="13" x2="8" y2="13"></line>
				<line x1="16" y1="17" x2="8" y2="17"></line>
				<polyline points="10 9 9 9 8 9"></polyline>
			</svg>
			<span>HumanWriteup</span>
		</a>
		
		<ul class="nav-links">
			<li><a href="/ai-rewriter" class="nav-link" class:active={$page.url.pathname === '/ai-rewriter'}>AI Humanizer</a></li>
			<li><a href="/ai-detector" class="nav-link" class:active={$page.url.pathname === '/ai-detector'}>AI Detector</a></li>
			<li><a href="/pricing" class="nav-link" class:active={$page.url.pathname === '/pricing'}>Pricing</a></li>
			<li><a href="/blog" class="nav-link" class:active={$page.url.pathname.startsWith('/blog')}>Blog</a></li>
			<li><a href="/faq" class="nav-link" class:active={$page.url.pathname === '/faq'}>FAQ</a></li>
		</ul>
		
		<div class="nav-actions">
			{#if data.user}
				<a href="/dashboard" class="btn btn-ghost btn-sm">Dashboard</a>
				<a href="/pricing" class="btn btn-primary btn-sm nav-cta">Get more words</a>
				<div class="user-menu-container">
					<button 
						class="user-menu-btn" 
						on:click|stopPropagation={toggleUserMenu}
						aria-label="User menu"
						aria-expanded={showUserMenu}
					>
						<span class="user-avatar">
							{data.user.email.charAt(0).toUpperCase()}
						</span>
					</button>
					{#if showUserMenu}
						<div class="user-menu">
							<div class="user-menu-header">
								<span class="user-email">{data.user.email}</span>
							</div>
							<div class="user-menu-items">
								<a href="/account" class="user-menu-item">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
										<circle cx="12" cy="7" r="4"></circle>
									</svg>
									Account
								</a>
								<a href="/billing" class="user-menu-item">
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
										<line x1="1" y1="10" x2="23" y2="10"></line>
									</svg>
									Billing
								</a>
								<div class="user-menu-divider"></div>
								<a href="/logout" class="user-menu-item user-menu-logout" data-sveltekit-reload>
									<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
										<polyline points="16 17 21 12 16 7"></polyline>
										<line x1="21" y1="12" x2="9" y2="12"></line>
									</svg>
									Sign out
								</a>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<a href="/login" class="btn btn-ghost btn-sm">Sign In</a>
				<a href="/login" class="btn btn-primary btn-sm nav-cta">Get Started</a>
			{/if}
		</div>
	</div>
</nav>

<!-- Main Content -->
<main>
	<slot />
</main>

<!-- Footer -->
<footer class="footer">
	<div class="container">
		<div class="footer-grid">
			<div class="footer-col">
				<h4>Product</h4>
				<ul>
					<li><a href="/ai-rewriter">AI Text Rewriter</a></li>
					<li><a href="/ai-detector">AI Detector</a></li>
					<li><a href="/pricing">Pricing</a></li>
				</ul>
			</div>
			<div class="footer-col">
				<h4>Resources</h4>
				<ul>
					<li><a href="/blog">Blog</a></li>
					<li><a href="/faq">FAQ</a></li>
				</ul>
			</div>
			<div class="footer-col">
				<h4>Legal</h4>
				<ul>
					<li><a href="/privacy">Privacy Policy</a></li>
					<li><a href="/terms">Terms of Service</a></li>
				</ul>
			</div>
			<div class="footer-col">
				<h4>Company</h4>
				<ul>
					<li><a href="/about">About</a></li>
					<li><a href="/contact">Contact</a></li>
				</ul>
			</div>
		</div>
		
		<div class="footer-bottom">
			<p class="footer-copyright">&copy; {new Date().getFullYear()} HumanWriteup. All rights reserved.</p>
			<p class="footer-note">AI detection tools are experimental. Results are informational only.</p>
		</div>
	</div>
</footer>

<style>
	.nav-link.active {
		color: var(--color-accent);
		font-weight: var(--font-weight-medium);
	}
	
	.footer-note {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	main {
		min-height: calc(100vh - 52px - 300px);
		overflow-x: hidden;
		width: 100%;
		max-width: 100vw;
	}
	
	/* Nav brand with icon */
	:global(.nav-brand) {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 600;
	}
	
	:global(.nav-brand .brand-icon) {
		color: var(--color-accent);
	}
	
	/* Nav CTA button */
	:global(.nav-cta) {
		padding: 8px 16px;
		font-weight: 500;
	}
	
	/* User Menu */
	.user-menu-container {
		position: relative;
	}
	
	.user-menu-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		padding: 0;
		background: transparent;
		border: none;
		border-radius: var(--radius-full);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.user-menu-btn:hover {
		background: rgba(0, 0, 0, 0.05);
	}
	
	.user-avatar {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-semibold);
		color: white;
		background: var(--color-accent);
		border-radius: var(--radius-full);
	}
	
	.user-menu {
		position: absolute;
		top: calc(100% + 8px);
		right: 0;
		width: 240px;
		background: white;
		border: 1px solid rgba(0, 0, 0, 0.08);
		border-radius: var(--radius-xl);
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
		overflow: hidden;
		z-index: var(--z-dropdown);
		animation: fadeInUp 0.15s ease-out;
	}
	
	@keyframes fadeInUp {
		from {
			opacity: 0;
			transform: translateY(-8px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
	
	.user-menu-header {
		padding: var(--space-4);
		border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.user-email {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	
	.user-menu-items {
		padding: var(--space-2) 0;
	}
	
	.user-menu-item {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
		text-decoration: none;
		transition: all var(--transition-fast);
	}
	
	.user-menu-item:hover {
		background: rgba(0, 0, 0, 0.04);
		color: var(--color-text-primary);
	}
	
	.user-menu-item svg {
		flex-shrink: 0;
		color: var(--color-text-tertiary);
	}
	
	.user-menu-item:hover svg {
		color: var(--color-text-secondary);
	}
	
	.user-menu-divider {
		height: 1px;
		margin: var(--space-2) 0;
		background: rgba(0, 0, 0, 0.06);
	}
	
	.user-menu-logout:hover {
		color: var(--color-error);
	}
	
	.user-menu-logout:hover svg {
		color: var(--color-error);
	}
	
	/* Mobile navigation improvements */
	@media (max-width: 768px) {
		:global(.nav) {
			padding: 0 var(--space-2);
			overflow-x: hidden;
		}
		
		:global(.nav-inner) {
			height: 56px;
			overflow-x: hidden;
		}
		
		:global(.nav-brand) {
			font-size: var(--font-size-base);
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			max-width: 150px;
		}
		
		:global(.nav-actions) {
			flex-shrink: 0;
			gap: var(--space-2);
		}
		
		:global(.nav-actions .btn) {
			padding: var(--space-2) var(--space-3);
			font-size: var(--font-size-xs);
			white-space: nowrap;
		}
		
		:global(.footer) {
			padding: var(--space-8) 0 var(--space-6);
		}
		
		:global(.footer-grid) {
			gap: var(--space-4);
		}
		
		:global(.footer-col h4) {
			margin-bottom: var(--space-3);
		}
		
		.user-menu {
			right: -var(--space-2);
			max-width: calc(100vw - var(--space-4));
		}
	}
	
	/* Better touch targets on mobile */
	@media (max-width: 480px) {
		:global(.nav) {
			padding: 0 var(--space-2);
		}
		
		:global(.nav-inner) {
			gap: var(--space-2);
		}
		
		:global(.nav-brand) {
			font-size: var(--font-size-sm);
			max-width: 120px;
		}
		
		:global(.nav-actions) {
			gap: var(--space-1);
		}
		
		:global(.btn) {
			min-height: 44px;
		}
		
		:global(.nav-actions .btn-sm) {
			min-height: 40px;
			padding: var(--space-2) var(--space-2);
			font-size: var(--font-size-xs);
		}
		
		.user-menu {
			right: -var(--space-2);
			left: -var(--space-2);
			width: calc(100vw - var(--space-4));
			max-width: calc(100vw - var(--space-4));
		}
		
		.user-email {
			word-break: break-all;
		}
	}
</style>
