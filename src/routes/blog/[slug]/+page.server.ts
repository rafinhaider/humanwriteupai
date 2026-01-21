import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	// Blog post server load - SEO metadata
	const { slug } = params;
	return { slug };
};
