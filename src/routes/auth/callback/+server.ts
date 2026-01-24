/**
 * /auth/callback - Auth Callback Handler
 * 
 * Handles:
 * - OAuth (Google) callback - exchanges code for session
 * - Email verification link clicks
 * - Password reset confirmation
 * 
 * SECURITY:
 * - Creates a fresh Supabase client to ensure cookies are properly set on the response
 * - Validates redirect URLs to prevent open redirect vulnerabilities
 * - Uses 303 redirects (POST-to-GET pattern) as per Supabase SSR requirements
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Google OAuth users are always treated as verified.
 */

import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createServerSupabaseClient } from '$lib/supabase/server';
import { ensureUserInDatabase } from '$lib/server/user-sync';

/**
 * Validate that a redirect path is safe (internal only).
 * Prevents open redirect vulnerabilities.
 */
function getSafeRedirectPath(path: string | null): string {
	// Default destination
	const defaultPath = '/account';
	
	if (!path) return defaultPath;
	
	// Must start with / and not be a protocol-relative URL (//)
	if (!path.startsWith('/') || path.startsWith('//')) {
		return defaultPath;
	}
	
	return path;
}

export const GET: RequestHandler = async (event) => {
	const { url } = event;
	const code = url.searchParams.get('code');
	const next = url.searchParams.get('redirect') || url.searchParams.get('next');
	const error = url.searchParams.get('error');
	const errorDescription = url.searchParams.get('error_description');

	// Handle error from OAuth provider
	if (error) {
		console.error('[Auth Callback] OAuth error:', error, errorDescription);
		const errorMessage = encodeURIComponent(errorDescription || error || 'Authentication failed');
		throw redirect(303, `/auth/login?error=${errorMessage}`);
	}

	// No code provided - redirect to login
	if (!code) {
		throw redirect(303, '/auth/login');
	}

	// Create a fresh Supabase client for this request
	// This ensures cookies set by exchangeCodeForSession are properly attached to the response
	const supabase = createServerSupabaseClient(event);

	// Exchange the OAuth code for a session
	const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

	if (exchangeError) {
		console.error('[Auth Callback] Code exchange error:', exchangeError.message);
		throw redirect(303, `/auth/login?error=${encodeURIComponent(exchangeError.message)}`);
	}

	if (!data.user) {
		console.error('[Auth Callback] No user returned from code exchange');
		throw redirect(303, '/auth/login?error=no_user');
	}

	// Sync user to Prisma database (ensures User record exists)
	// This handles both OAuth signups and email verification callbacks
	try {
		if (data.user.email) {
			await ensureUserInDatabase(data.user.id, data.user.email);
		}
	} catch (syncError) {
		console.error('[Auth Callback] Failed to sync user to database:', syncError);
		// Continue anyway - auth was successful, user sync is not critical for login
	}

	// Check if user is verified (Google OAuth users are always verified)
	const isGoogleUser = data.user.app_metadata?.provider === 'google' ||
		data.user.app_metadata?.providers?.includes('google');
	const isVerified = data.user.email_confirmed_at !== null || isGoogleUser;

	if (!isVerified) {
		// Unverified email user - send to check-email page
		throw redirect(303, '/check-email');
	}

	// Verified user - redirect to safe destination
	const safePath = getSafeRedirectPath(next);
	throw redirect(303, safePath);
};
