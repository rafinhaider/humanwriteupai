/**
 * /check-email - Legacy Route Redirect
 * 
 * This route has been moved to /auth/verify.
 * Redirect for backward compatibility.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	// Preserve any query parameters
	const next = url.searchParams.get('next') || url.searchParams.get('redirect');
	const verifyUrl = next 
		? `/auth/verify?next=${encodeURIComponent(next)}`
		: '/auth/verify';
	
	throw redirect(301, verifyUrl);
};
