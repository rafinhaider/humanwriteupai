// @ts-nocheck
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load = async ({ locals }: Parameters<PageServerLoad>[0]) => {
	// Require authentication for billing page
	if (!locals.user) {
		throw redirect(302, '/');
	}
	return {};
};
