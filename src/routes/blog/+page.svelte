<script lang="ts">
	import type { PageData } from './$types';
	
	export let data: PageData;
	
	const { seo, posts, categories, featuredPosts } = data;
	
	// Filter state
	let activeCategory = 'All';
	
	$: filteredPosts = activeCategory === 'All' 
		? posts 
		: posts.filter(p => p.category === activeCategory);
	
	function formatDate(dateString: string): string {
		const date = new Date(dateString);
		return date.toLocaleDateString('en-US', { 
			year: 'numeric', 
			month: 'long', 
			day: 'numeric' 
		});
	}
</script>

<svelte:head>
	<title>{seo.title} | HumanWriteup</title>
	<meta name="description" content={seo.description} />
	<link rel="canonical" href={seo.canonical} />
	
	<!-- Open Graph -->
	<meta property="og:title" content="{seo.title} | HumanWriteup" />
	<meta property="og:description" content={seo.description} />
	<meta property="og:url" content={seo.canonical} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="HumanWriteup" />
	
	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="{seo.title} | HumanWriteup" />
	<meta name="twitter:description" content={seo.description} />
	
	<!-- Schema.org BreadcrumbList -->
	{@html `<script type="application/ld+json">${JSON.stringify({
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		"itemListElement": [
			{
				"@type": "ListItem",
				"position": 1,
				"name": "Home",
				"item": "https://humanwriteup.com"
			},
			{
				"@type": "ListItem",
				"position": 2,
				"name": "Blog",
				"item": "https://humanwriteup.com/blog"
			}
		]
	})}</script>`}
</svelte:head>

<div class="blog-page">
	<!-- Hero Section -->
	<section class="blog-hero">
		<div class="container">
			<h1>Blog</h1>
			<p class="hero-subtext">Insights on AI writing, content creation, and human-AI collaboration</p>
		</div>
	</section>
	
	<!-- Featured Posts -->
	{#if featuredPosts.length > 0}
		<section class="featured-section">
			<div class="container">
				<h2 class="section-label">Featured</h2>
				<div class="featured-grid">
					{#each featuredPosts as post}
						<a href="/blog/{post.slug}" class="featured-card glass-card">
							<div class="post-meta">
								<span class="post-category">{post.category}</span>
								<span class="post-date">{formatDate(post.date)}</span>
							</div>
							<h3 class="post-title">{post.title}</h3>
							<p class="post-excerpt">{post.excerpt}</p>
							<span class="post-read-time">{post.readTime}</span>
						</a>
					{/each}
				</div>
			</div>
		</section>
	{/if}
	
	<!-- All Posts -->
	<section class="posts-section section">
		<div class="container">
			<!-- Category Filter -->
			<div class="filter-bar">
				<h2 class="section-label">All Posts</h2>
				<div class="category-tabs" role="tablist" aria-label="Filter by category">
					{#each categories as category}
						<button
							class="category-tab"
							class:active={activeCategory === category}
							role="tab"
							aria-selected={activeCategory === category}
							on:click={() => activeCategory = category}
						>
							{category}
						</button>
					{/each}
				</div>
			</div>
			
			<!-- Posts Grid -->
			<div class="posts-grid">
				{#each filteredPosts as post}
					<a href="/blog/{post.slug}" class="post-card glass-card">
						<div class="post-content">
							<div class="post-meta">
								<span class="post-category">{post.category}</span>
								<span class="post-date">{formatDate(post.date)}</span>
							</div>
							<h3 class="post-title">{post.title}</h3>
							<p class="post-excerpt">{post.excerpt}</p>
						</div>
						<div class="post-footer">
							<span class="post-read-time">{post.readTime}</span>
							<span class="post-link">
								Read more
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M5 12h14"></path>
									<path d="m12 5 7 7-7 7"></path>
								</svg>
							</span>
						</div>
					</a>
				{:else}
					<div class="no-posts">
						<p>No posts found in this category.</p>
					</div>
				{/each}
			</div>
		</div>
	</section>
	
	<!-- Newsletter CTA -->
	<section class="newsletter-section">
		<div class="container">
			<div class="newsletter-card glass-card-static">
				<div class="newsletter-content">
					<h2>Stay updated</h2>
					<p>Get the latest insights on AI writing delivered to your inbox.</p>
				</div>
				<form class="newsletter-form" on:submit|preventDefault>
					<input 
						type="email" 
						class="input newsletter-input" 
						placeholder="Enter your email"
						aria-label="Email address"
					/>
					<button type="submit" class="btn btn-primary">Subscribe</button>
				</form>
			</div>
		</div>
	</section>
</div>

<style>
	.blog-page {
		min-height: calc(100vh - 52px - 300px);
	}
	
	/* Hero */
	.blog-hero {
		padding: var(--space-16) 0 var(--space-12);
		text-align: center;
		background: linear-gradient(180deg, #dcfce7 0%, #f0fdf4 100%);
	}
	
	.blog-hero h1 {
		font-size: var(--font-size-5xl);
		font-weight: var(--font-weight-bold);
		letter-spacing: -0.03em;
		margin-bottom: var(--space-4);
	}
	
	.hero-subtext {
		font-size: var(--font-size-xl);
		color: var(--color-text-secondary);
		max-width: 500px;
		margin: 0 auto;
	}
	
	/* Section Label */
	.section-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-tertiary);
		text-transform: uppercase;
		letter-spacing: var(--letter-spacing-wide);
		margin-bottom: var(--space-4);
	}
	
	/* Featured Section */
	.featured-section {
		padding: var(--space-8) 0 var(--space-12);
		margin-top: -var(--space-4);
	}
	
	.featured-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--space-6);
	}
	
	.featured-card {
		display: flex;
		flex-direction: column;
		padding: var(--space-8);
		text-decoration: none;
		color: inherit;
		min-height: 280px;
	}
	
	.featured-card:hover {
		color: inherit;
	}
	
	/* Post Meta */
	.post-meta {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-bottom: var(--space-3);
	}
	
	.post-category {
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-semibold);
		color: var(--color-accent);
		padding: var(--space-1) var(--space-2);
		background: var(--color-accent-light);
		border-radius: var(--radius-sm);
	}
	
	.post-date {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	/* Post Content */
	.post-title {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		line-height: var(--line-height-snug);
		margin-bottom: var(--space-3);
		color: var(--color-text-primary);
	}
	
	.featured-card .post-title {
		font-size: var(--font-size-2xl);
	}
	
	.post-excerpt {
		font-size: var(--font-size-sm);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-secondary);
		flex-grow: 1;
		margin-bottom: var(--space-4);
	}
	
	.post-read-time {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	/* Filter Bar */
	.filter-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
	}
	
	.category-tabs {
		display: flex;
		gap: var(--space-2);
		flex-wrap: wrap;
	}
	
	.category-tab {
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-family);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
		background: transparent;
		border: 1px solid transparent;
		border-radius: var(--radius-full);
		cursor: pointer;
		transition: all var(--transition-fast);
	}
	
	.category-tab:hover {
		background: rgba(0, 0, 0, 0.04);
		color: var(--color-text-primary);
	}
	
	.category-tab.active {
		background: var(--color-accent);
		color: white;
		border-color: var(--color-accent);
	}
	
	/* Posts Grid */
	.posts-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 24px;
	}
	
	.post-card {
		display: flex;
		flex-direction: column;
		padding: 20px;
		text-decoration: none;
		color: inherit;
		background: white;
		border-radius: 16px;
		box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
		transition: transform 0.2s, box-shadow 0.2s;
	}
	
	.post-card:hover {
		color: inherit;
		transform: translateY(-4px);
		box-shadow: 0 8px 25px rgba(0, 0, 0, 0.1);
	}
	
	.post-content {
		flex-grow: 1;
	}
	
	.post-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: var(--space-4);
		padding-top: var(--space-4);
		border-top: 1px solid rgba(0, 0, 0, 0.06);
	}
	
	.post-link {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-accent);
		transition: gap var(--transition-fast);
	}
	
	.post-card:hover .post-link {
		gap: var(--space-2);
	}
	
	.no-posts {
		grid-column: 1 / -1;
		text-align: center;
		padding: var(--space-12);
	}
	
	.no-posts p {
		color: var(--color-text-tertiary);
	}
	
	/* Newsletter */
	.newsletter-section {
		padding: var(--space-12) 0 var(--space-16);
		background: #fafafa;
	}
	
	.newsletter-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-8);
		padding: var(--space-8);
		max-width: 900px;
		margin: 0 auto;
	}
	
	.newsletter-content h2 {
		font-size: var(--font-size-2xl);
		margin-bottom: var(--space-2);
	}
	
	.newsletter-content p {
		margin: 0;
	}
	
	.newsletter-form {
		display: flex;
		gap: var(--space-3);
		flex-shrink: 0;
	}
	
	.newsletter-input {
		width: 260px;
	}
	
	/* Responsive */
	@media (max-width: 1024px) {
		.posts-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	
	@media (max-width: 768px) {
		.blog-hero {
			padding: var(--space-12) 0 var(--space-8);
		}
		
		.blog-hero h1 {
			font-size: var(--font-size-4xl);
		}
		
		.hero-subtext {
			font-size: var(--font-size-lg);
		}
		
		.featured-grid,
		.posts-grid {
			grid-template-columns: 1fr;
		}
		
		.featured-card {
			min-height: auto;
			padding: var(--space-6);
		}
		
		.featured-card .post-title {
			font-size: var(--font-size-xl);
		}
		
		.filter-bar {
			flex-direction: column;
			align-items: flex-start;
		}
		
		.newsletter-card {
			flex-direction: column;
			text-align: center;
		}
		
		.newsletter-form {
			flex-direction: column;
			width: 100%;
		}
		
		.newsletter-input {
			width: 100%;
		}
	}
</style>
