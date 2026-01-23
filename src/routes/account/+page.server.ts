import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	// Require authentication for account page
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname);
		throw redirect(302, `/login?redirect=${redirectTo}`);
	}
	return {
		user: locals.user
	};
};
