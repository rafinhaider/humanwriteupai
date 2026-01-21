import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	// Homepage server load - SEO metadata
	// No API calls on load per Phase 1 constraints
	return {
		seo: {
			title: 'HumanWriteup - Make AI Text Sound Human',
			description: 'Transform AI-generated content into natural, human-like text. Our secure AI text rewriter and detector tools help you create authentic content with server-side processing.',
			canonical: 'https://humanwriteup.com/'
		}
	};
};
