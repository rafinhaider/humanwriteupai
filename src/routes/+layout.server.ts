/**
 * Root Layout Server Load
 * 
 * Passes user authentication state to all pages.
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * The user object includes isEmailVerified which determines access level:
 * - true: Full access (AI tools, dashboard, billing, history)
 * - false: No access to AI tools, no billing access
 * 
 * Google OAuth users are always treated as verified.
 */

import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	// Return user data for layout and child pages
	// user will be null if not authenticated
	return {
		user: locals.user
	};
};
