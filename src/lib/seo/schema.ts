// Schema.org markup utilities

export interface SoftwareApplicationSchema {
	name: string;
	description: string;
	applicationCategory: string;
	operatingSystem: string;
	offers?: {
		price: string;
		priceCurrency: string;
	};
}

export interface FAQPageSchema {
	questions: {
		question: string;
		answer: string;
	}[];
}

export interface BreadcrumbSchema {
	items: {
		name: string;
		url: string;
	}[];
}

// Schema utility functions will be implemented here
// - generateSoftwareApplicationSchema(data: SoftwareApplicationSchema)
// - generateFAQPageSchema(data: FAQPageSchema)
// - generateBreadcrumbSchema(data: BreadcrumbSchema)
// - generateArticleSchema(article)
