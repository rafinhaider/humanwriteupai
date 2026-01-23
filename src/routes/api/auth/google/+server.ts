import type { RequestHandler } from './$types';
import { redirect } from '@sveltejs/kit';
import { getGoogleAuthUrl, isGoogleOAuthConfigured } from '$lib/server/auth';

// GET /api/auth/google - Initiate Google OAuth flow
export const GET: RequestHandler = async ({ cookies, url }) => {
	// Check if Google OAuth is configured
	if (!isGoogleOAuthConfigured()) {
		return new Response(
			JSON.stringify({ error: 'Google sign-in is not configured' }),
			{ 
				status: 503, 
				headers: { 'Content-Type': 'application/json' } 
			}
		);
	}

	// Get redirect destination from query params
	const redirectTo = url.searchParams.get('redirect') || '/dashboard';

	// Generate Google OAuth URL
	const authUrl = getGoogleAuthUrl(cookies, redirectTo);

	if (!authUrl) {
		return new Response(
			JSON.stringify({ error: 'Failed to generate Google sign-in URL' }),
			{ 
				status: 500, 
				headers: { 'Content-Type': 'application/json' } 
			}
		);
	}

	// Redirect to Google
	throw redirect(302, authUrl);
};

// Force Node.js runtime for compatibility
export const config = {
	runtime: 'nodejs20.x'
};
