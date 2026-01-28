/**
 * /logout - Legacy logout route redirect
 * 
 * Redirects to the new Supabase Auth logout route.
 * Kept for   backward compatibility with existing links.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Sign out via Supabase
	if (locals.user) {
		await locals.supabase.auth.signOut();
	}
	
	// Redirect to home
	throw redirect(302, '/');
};
