<script lang="ts">
	import '../app.css';
	import type { LayoutData } from './$types';
	
	export let data: LayoutData;
	
	// Get current path for active nav highlighting
	import { page } from '$app/stores';
</script>

<!-- Navigation -->
<nav class="nav">
	<div class="container nav-inner">
		<a href="/" class="nav-brand">HumanWriteup</a>
		
		<ul class="nav-links">
			<li><a href="/ai-rewriter" class="nav-link" class:active={$page.url.pathname === '/ai-rewriter'}>Rewriter</a></li>
			<li><a href="/ai-detector" class="nav-link" class:active={$page.url.pathname === '/ai-detector'}>Detector</a></li>
			<li><a href="/pricing" class="nav-link" class:active={$page.url.pathname === '/pricing'}>Pricing</a></li>
			<li><a href="/blog" class="nav-link" class:active={$page.url.pathname.startsWith('/blog')}>Blog</a></li>
			<li><a href="/faq" class="nav-link" class:active={$page.url.pathname === '/faq'}>FAQ</a></li>
		</ul>
		
		<div class="nav-actions">
			{#if data.user}
				<a href="/dashboard" class="btn btn-ghost btn-sm">Dashboard</a>
			{:else}
				<a href="/dashboard" class="btn btn-primary btn-sm">Get Started</a>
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
		color: var(--color-text-primary);
	}
	
	.footer-note {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	main {
		min-height: calc(100vh - 52px - 300px);
	}
	
	/* Mobile navigation improvements */
	@media (max-width: 768px) {
		:global(.nav) {
			padding: 0 var(--space-2);
		}
		
		:global(.nav-inner) {
			height: 56px;
		}
		
		:global(.nav-brand) {
			font-size: var(--font-size-base);
		}
		
		:global(.nav-actions .btn) {
			padding: var(--space-2) var(--space-4);
			font-size: var(--font-size-sm);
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
	}
	
	/* Better touch targets on mobile */
	@media (max-width: 480px) {
		:global(.btn) {
			min-height: 44px;
		}
		
		:global(.nav-actions .btn-sm) {
			min-height: 40px;
			padding: var(--space-2) var(--space-3);
		}
	}
</style>
