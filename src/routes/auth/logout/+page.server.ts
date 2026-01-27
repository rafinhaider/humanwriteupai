/**
 * /auth/logout - User Logout
 * 
 * Logout Flow:
 * 1. User clicks Logout
 * 2. App calls Supabase signOut
 * 3. Session cookies cleared
 * 4. Redirect to /
 * 
 * Supabase Auth handles session invalidation.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Sign out if logged in
	if (locals.user) {
		await locals.supabase.auth.signOut();
	}
	
	// Always redirect to home
	throw redirect(303, '/');
};

export const actions: Actions = {
	default: async ({ locals }) => {
		// Sign out the user
		await locals.supabase.auth.signOut();
		
		// Redirect to home
		throw redirect(303, '/');
	}
};
