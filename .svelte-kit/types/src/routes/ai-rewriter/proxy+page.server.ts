// @ts-nocheck
import type { PageServerLoad } from './$types';

export const load = async () => {
	// AI Rewriter server load - SEO metadata
	// No API calls on load per Phase 2 constraints
	return {
		seo: {
			title: 'AI Text Rewriter - Transform AI Text to Human',
			description: 'Transform AI-generated content into natural, human-like text. Our secure AI text rewriter preserves your meaning while making text sound authentic.',
			canonical: 'https://humanwriteup.com/ai-rewriter'
		}
	};
};
;null as any as PageServerLoad;