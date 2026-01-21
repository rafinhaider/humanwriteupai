<script lang="ts">
	import type { PageData } from './$types';
	
	export let data: PageData;
	
	const { seo, post } = data;
	
	function formatDate(dateString: string): string {
		const date = new Date(dateString);
		return date.toLocaleDateString('en-US', { 
			year: 'numeric', 
			month: 'long', 
			day: 'numeric' 
		});
	}
	
	// Generate Article schema
	const articleSchema = {
		"@context": "https://schema.org",
		"@type": "Article",
		"headline": post.title,
		"description": post.excerpt,
		"datePublished": post.date,
		"dateModified": post.date,
		"author": {
			"@type": "Organization",
			"name": post.author.name
		},
		"publisher": {
			"@type": "Organization",
			"name": "HumanWriteup",
			"url": "https://humanwriteup.com"
		},
		"mainEntityOfPage": {
			"@type": "WebPage",
			"@id": seo.canonical
		}
	};
	
	// Generate BreadcrumbList schema
	const breadcrumbSchema = {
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
			},
			{
				"@type": "ListItem",
				"position": 3,
				"name": post.title,
				"item": seo.canonical
			}
		]
	};
</script>

<svelte:head>
	<title>{seo.title} | HumanWriteup Blog</title>
	<meta name="description" content={seo.description} />
	<link rel="canonical" href={seo.canonical} />
	
	<!-- Open Graph -->
	<meta property="og:title" content={seo.title} />
	<meta property="og:description" content={seo.description} />
	<meta property="og:url" content={seo.canonical} />
	<meta property="og:type" content="article" />
	<meta property="og:site_name" content="HumanWriteup" />
	<meta property="article:published_time" content={post.date} />
	<meta property="article:section" content={post.category} />
	
	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={seo.title} />
	<meta name="twitter:description" content={seo.description} />
	
	<!-- Schema.org Article -->
	{@html `<script type="application/ld+json">${JSON.stringify(articleSchema)}</script>`}
	{@html `<script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>`}
</svelte:head>

<article class="blog-article">
	<!-- Breadcrumb -->
	<nav class="breadcrumb-nav" aria-label="Breadcrumb">
		<div class="container container-narrow">
			<ol class="breadcrumb">
				<li><a href="/">Home</a></li>
				<li><a href="/blog">Blog</a></li>
				<li aria-current="page">{post.title}</li>
			</ol>
		</div>
	</nav>
	
	<!-- Article Header -->
	<header class="article-header">
		<div class="container container-narrow">
			<div class="article-meta">
				<span class="article-category">{post.category}</span>
				<span class="article-date">{formatDate(post.date)}</span>
				<span class="article-read-time">{post.readTime}</span>
			</div>
			<h1>{post.title}</h1>
			<p class="article-excerpt">{post.excerpt}</p>
			<div class="article-author">
				<div class="author-avatar">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
						<circle cx="12" cy="7" r="4"></circle>
					</svg>
				</div>
				<div class="author-info">
					<span class="author-name">{post.author.name}</span>
					<span class="author-role">{post.author.role}</span>
				</div>
			</div>
		</div>
	</header>
	
	<!-- Article Content -->
	<div class="article-content">
		<div class="container container-narrow">
			<div class="prose">
				{@html post.content
					.replace(/## (.*)/g, '<h2>$1</h2>')
					.replace(/### (.*)/g, '<h3>$1</h3>')
					.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
					.replace(/\*(.*?)\*/g, '<em>$1</em>')
					.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>')
					.replace(/^- (.*)/gm, '<li>$1</li>')
					.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
					.replace(/\n\n/g, '</p><p>')
					.replace(/^(?!<[huplo])/gm, '<p>')
					.replace(/(?<![>])$/gm, '</p>')
					.replace(/<p><\/p>/g, '')
					.replace(/<p>(<[hulo])/g, '$1')
					.replace(/(<\/[hulo][^>]*>)<\/p>/g, '$1')
				}
			</div>
		</div>
	</div>
	
	<!-- Article Footer -->
	<footer class="article-footer">
		<div class="container container-narrow">
			<!-- Share Section -->
			<div class="share-section glass-card-static">
				<span class="share-label">Found this helpful?</span>
				<div class="share-actions">
					<a 
						href="https://twitter.com/intent/tweet?text={encodeURIComponent(post.title)}&url={encodeURIComponent(seo.canonical)}" 
						target="_blank" 
						rel="noopener noreferrer"
						class="btn btn-secondary btn-sm"
					>
						Share on Twitter
					</a>
					<button 
						class="btn btn-secondary btn-sm"
						on:click={() => navigator.clipboard.writeText(seo.canonical)}
					>
						Copy Link
					</button>
				</div>
			</div>
			
			<!-- CTA -->
			<div class="article-cta glass-card-static">
				<h2>Ready to try HumanWriteup?</h2>
				<p>Transform your AI-generated content into natural, human-like text.</p>
				<div class="cta-buttons">
					<a href="/ai-rewriter" class="btn btn-primary">Try Rewriter Free</a>
					<a href="/ai-detector" class="btn btn-ghost">Try Detector</a>
				</div>
			</div>
			
			<!-- Back to Blog -->
			<div class="back-link">
				<a href="/blog" class="btn btn-ghost">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="m15 18-6-6 6-6"></path>
					</svg>
					Back to Blog
				</a>
			</div>
		</div>
	</footer>
</article>

<style>
	.blog-article {
		min-height: calc(100vh - 52px - 300px);
	}
	
	/* Breadcrumb */
	.breadcrumb-nav {
		padding: var(--space-4) 0;
		background: var(--color-bg-secondary);
		border-bottom: 1px solid rgba(0, 0, 0, 0.05);
	}
	
	.breadcrumb {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		list-style: none;
		font-size: var(--font-size-sm);
	}
	
	.breadcrumb li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	
	.breadcrumb li:not(:last-child)::after {
		content: '/';
		color: var(--color-text-tertiary);
	}
	
	.breadcrumb a {
		color: var(--color-text-secondary);
	}
	
	.breadcrumb a:hover {
		color: var(--color-accent);
	}
	
	.breadcrumb li[aria-current="page"] {
		color: var(--color-text-tertiary);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 200px;
	}
	
	/* Article Header */
	.article-header {
		padding: var(--space-12) 0 var(--space-8);
		background: var(--gradient-hero);
	}
	
	.article-meta {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		margin-bottom: var(--space-4);
		flex-wrap: wrap;
	}
	
	.article-category {
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-semibold);
		color: var(--color-accent);
		padding: var(--space-1) var(--space-3);
		background: var(--color-accent-light);
		border-radius: var(--radius-full);
	}
	
	.article-date,
	.article-read-time {
		font-size: var(--font-size-sm);
		color: var(--color-text-tertiary);
	}
	
	.article-header h1 {
		font-size: var(--font-size-4xl);
		font-weight: var(--font-weight-bold);
		letter-spacing: -0.02em;
		line-height: var(--line-height-tight);
		margin-bottom: var(--space-4);
	}
	
	.article-excerpt {
		font-size: var(--font-size-xl);
		color: var(--color-text-secondary);
		line-height: var(--line-height-relaxed);
		margin-bottom: var(--space-6);
	}
	
	.article-author {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	
	.author-avatar {
		width: 40px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-accent-light);
		color: var(--color-accent);
		border-radius: var(--radius-full);
	}
	
	.author-info {
		display: flex;
		flex-direction: column;
	}
	
	.author-name {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-primary);
	}
	
	.author-role {
		font-size: var(--font-size-xs);
		color: var(--color-text-tertiary);
	}
	
	/* Article Content */
	.article-content {
		padding: var(--space-12) 0;
	}
	
	/* Prose Styling */
	.prose {
		font-size: var(--font-size-lg);
		line-height: var(--line-height-relaxed);
		color: var(--color-text-secondary);
	}
	
	.prose :global(h2) {
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		margin-top: var(--space-10);
		margin-bottom: var(--space-4);
	}
	
	.prose :global(h3) {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
		margin-top: var(--space-8);
		margin-bottom: var(--space-3);
	}
	
	.prose :global(p) {
		margin-bottom: var(--space-4);
	}
	
	.prose :global(strong) {
		font-weight: var(--font-weight-semibold);
		color: var(--color-text-primary);
	}
	
	.prose :global(a) {
		color: var(--color-accent);
		text-decoration: underline;
		text-decoration-color: rgba(0, 113, 227, 0.3);
		text-underline-offset: 2px;
	}
	
	.prose :global(a:hover) {
		text-decoration-color: var(--color-accent);
	}
	
	.prose :global(ul) {
		margin: var(--space-4) 0;
		padding-left: var(--space-6);
	}
	
	.prose :global(li) {
		margin-bottom: var(--space-2);
	}
	
	.prose :global(li::marker) {
		color: var(--color-accent);
	}
	
	/* Article Footer */
	.article-footer {
		padding-bottom: var(--space-16);
	}
	
	.share-section {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		padding: var(--space-6);
		margin-bottom: var(--space-6);
	}
	
	.share-label {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--color-text-secondary);
	}
	
	.share-actions {
		display: flex;
		gap: var(--space-3);
	}
	
	.article-cta {
		text-align: center;
		padding: var(--space-10);
		margin-bottom: var(--space-8);
	}
	
	.article-cta h2 {
		margin-bottom: var(--space-2);
	}
	
	.article-cta p {
		margin-bottom: var(--space-6);
	}
	
	.cta-buttons {
		display: flex;
		gap: var(--space-4);
		justify-content: center;
		flex-wrap: wrap;
	}
	
	.back-link {
		text-align: center;
	}
	
	/* Responsive */
	@media (max-width: 768px) {
		.article-header {
			padding: var(--space-8) 0 var(--space-6);
		}
		
		.article-header h1 {
			font-size: var(--font-size-3xl);
		}
		
		.article-excerpt {
			font-size: var(--font-size-lg);
		}
		
		.prose {
			font-size: var(--font-size-base);
		}
		
		.prose :global(h2) {
			font-size: var(--font-size-xl);
		}
		
		.prose :global(h3) {
			font-size: var(--font-size-lg);
		}
		
		.share-section {
			flex-direction: column;
			text-align: center;
		}
		
		.share-actions {
			flex-wrap: wrap;
			justify-content: center;
		}
		
		.article-cta {
			padding: var(--space-8);
		}
		
		.breadcrumb li[aria-current="page"] {
			max-width: 150px;
		}
	}
</style>
