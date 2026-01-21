// Sitemap generation utilities

export interface SitemapEntry {
	loc: string;
	lastmod?: string;
	changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
	priority?: number;
}

// Sitemap utility functions will be implemented here
// - generateSitemap(entries: SitemapEntry[])
// - getStaticPages(): SitemapEntry[]
// - getBlogPosts(): Promise<SitemapEntry[]>
