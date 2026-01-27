/**
 * Dashboard Layout - Protected Route
 * 
 * Access Control:
 * - Not logged in → redirect to /auth/login
 * - Logged in but NOT verified → redirect to /auth/verify
 * - Verified users → allowed
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for dashboard access.
 */

import type { LayoutServerLoad } from './$types';
import { requireVerifiedAuth } from '$lib/server/auth';

export const load: LayoutServerLoad = async (event) => {
	// Require authenticated AND verified user
	// Throws redirect to /auth/login or /auth/verify if not satisfied
	requireVerifiedAuth(event);

	// event.locals.user is now guaranteed to be non-null and verified
	return {
		user: {
			id: event.locals.user.id,
			email: event.locals.user.email,
			isEmailVerified: event.locals.user.isEmailVerified
		}
	};
};
