import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Return user data for layout
	return {
		user: locals.user
	};
};
