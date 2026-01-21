// @ts-nocheck
import type { PageServerLoad } from './$types';

export const load = async ({ params }: Parameters<PageServerLoad>[0]) => {
	// Blog post server load - SEO metadata
	const { slug } = params;
	return { slug };
};
