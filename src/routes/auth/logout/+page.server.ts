/**
 * /auth/logout - User Logout
 * 
 * Supabase Auth handles session invalidation.
 * This route signs out the user and redirects to home.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Sign out if logged in
	if (locals.user) {
		await locals.supabase.auth.signOut();
	}
	
	// Always redirect to home
	throw redirect(302, '/');
};

export const actions: Actions = {
	default: async ({ locals }) => {
		// Sign out the user
		await locals.supabase.auth.signOut();
		
		// Redirect to home
		throw redirect(302, '/');
	}
};
