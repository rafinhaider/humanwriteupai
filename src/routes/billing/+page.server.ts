import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Require authentication for billing page
	if (!locals.user) {
		throw redirect(302, '/');
	}
	return {};
};
