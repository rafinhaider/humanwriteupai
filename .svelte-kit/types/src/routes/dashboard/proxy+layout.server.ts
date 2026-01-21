// @ts-nocheck
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load = async ({ locals }: Parameters<LayoutServerLoad>[0]) => {
	// Require authentication for dashboard
	if (!locals.user) {
		throw redirect(302, '/');
	}
	return {
		user: locals.user
	};
};
