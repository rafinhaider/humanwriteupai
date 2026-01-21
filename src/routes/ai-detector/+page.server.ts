import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	// AI Detector server load - SEO metadata
	// No API calls on load per Phase 3 constraints
	return {
		seo: {
			title: 'AI Content Detector - Analyze Text for AI Probability',
			description: 'Analyze text to receive an informational AI detection score. Results are experimental estimates only and should not be relied upon as definitive proof.',
			canonical: 'https://humanwriteup.com/ai-detector'
		}
	};
};
