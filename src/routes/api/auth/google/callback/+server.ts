import type { RequestHandler } from './$types';
import { redirect } from '@sveltejs/kit';
import { handleGoogleCallback, getOAuthRedirect } from '$lib/server/auth';

// GET /api/auth/google/callback - Handle Google OAuth callback
export const GET: RequestHandler = async ({ url, cookies }) => {
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const error = url.searchParams.get('error');

	// Handle errors from Google
	if (error) {
		console.error('[Auth] Google OAuth error:', error);
		const errorDescription = url.searchParams.get('error_description') || 'Authentication was cancelled';
		throw redirect(302, `/login?error=${encodeURIComponent(errorDescription)}`);
	}

	// Validate required parameters
	if (!code || !state) {
		throw redirect(302, '/login?error=Invalid+OAuth+response');
	}

	// Handle the callback
	const result = await handleGoogleCallback(code, state, cookies);

	if (!result.success) {
		throw redirect(302, `/login?error=${encodeURIComponent(result.error || 'Authentication failed')}`);
	}

	// Get redirect destination and redirect
	const redirectTo = getOAuthRedirect(cookies);
	throw redirect(302, redirectTo);
};

// Force Node.js runtime for compatibility
export const config = {
	runtime: 'nodejs20.x'
};
