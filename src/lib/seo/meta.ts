// SEO Metadata utilities

export interface MetaData {
	title: string;
	description: string;
	canonical: string;
	robots?: string;
}

export interface OpenGraphData {
	title: string;
	description: string;
	url: string;
	image?: string;
	type?: 'website' | 'article';
	siteName?: string;
}

export interface TwitterCardData {
	card: 'summary' | 'summary_large_image';
	title: string;
	description: string;
	image?: string;
}

// Meta utility functions will be implemented here
// - generateMeta(data: MetaData)
// - generateOpenGraph(data: OpenGraphData)
// - generateTwitterCard(data: TwitterCardData)
// - getCanonicalUrl(path: string)
