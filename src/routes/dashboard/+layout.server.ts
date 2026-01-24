/**
 * Dashboard Layout - Protected Route
 * 
 * Access Control (OPTION A):
 * - Not logged in → redirect to /auth/login
 * - Logged in but NOT verified → redirect to /check-email
 * - Verified users → allowed
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for dashboard access.
 */

import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	// Require authentication for dashboard
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname);
		throw redirect(302, `/auth/login?redirect=${redirectTo}`);
	}

	// Require email verification (OPTION A)
	// Unverified users are redirected to check-email
	if (!locals.user.isEmailVerified) {
		throw redirect(302, '/check-email');
	}

	return {
		user: {
			id: locals.user.id,
			email: locals.user.email,
			isEmailVerified: locals.user.isEmailVerified
		}
	};
};
