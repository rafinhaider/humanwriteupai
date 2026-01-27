/**
 * /login - Legacy login route redirect
 * 
 * Redirects to the new Supabase Auth login route.
 * Kept for backward compatibility with existing links.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	// Preserve intent - check both old 'redirect' and new 'next' params
	const next = url.searchParams.get('next') || url.searchParams.get('redirect') || '/dashboard';
	throw redirect(302, `/auth/login?next=${encodeURIComponent(next)}`);
};
