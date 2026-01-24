/**
 * /auth/callback - Auth Callback Handler
 * 
 * Handles:
 * - Email verification link clicks
 * - OAuth (Google) callback
 * - Password reset confirmation
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Google OAuth users are always treated as verified.
 */

import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ensureUserInDatabase } from '$lib/server/user-sync';

export const GET: RequestHandler = async ({ url, locals }) => {
	const code = url.searchParams.get('code');
	const next = url.searchParams.get('redirect') || url.searchParams.get('next') || '/dashboard';
	const error = url.searchParams.get('error');
	const errorDescription = url.searchParams.get('error_description');

	// Handle error from OAuth provider
	if (error) {
		console.error('[Auth Callback] OAuth error:', error, errorDescription);
		const errorMessage = encodeURIComponent(errorDescription || error || 'Authentication failed');
		throw redirect(302, `/auth/login?error=${errorMessage}`);
	}

	// Exchange code for session
	if (code) {
		const { data, error: exchangeError } = await locals.supabase.auth.exchangeCodeForSession(code);

		if (exchangeError) {
			console.error('[Auth Callback] Code exchange error:', exchangeError.message);
			throw redirect(302, `/auth/login?error=${encodeURIComponent(exchangeError.message)}`);
		}

		if (data.user) {
			// Sync user to database (ensures User record exists)
			// This handles both OAuth signups and email verification callbacks
			try {
				if (data.user.email) {
					await ensureUserInDatabase(data.user.id, data.user.email);
				}
			} catch (syncError) {
				console.error('[Auth Callback] Failed to sync user to database:', syncError);
				// Continue anyway - user can still authenticate
			}

			// Check if user is verified (Google users are always verified)
			const isGoogleUser = data.user.app_metadata?.provider === 'google' ||
				data.user.app_metadata?.providers?.includes('google');
			const isVerified = data.user.email_confirmed_at !== null || isGoogleUser;

			if (isVerified) {
				// Verified user - redirect to intended destination
				// Ensure the redirect is to a safe local path
				const safePath = next.startsWith('/') ? next : '/dashboard';
				throw redirect(302, safePath);
			} else {
				// Email was just verified via link, or user is still unverified
				// If they clicked the verification link, they should now be verified
				// Refresh the session to get updated verification status
				const { data: sessionData } = await locals.supabase.auth.getSession();
				
				if (sessionData.session?.user.email_confirmed_at) {
					const safePath = next.startsWith('/') ? next : '/dashboard';
					throw redirect(302, safePath);
				}
				
				// Still not verified - send to check-email
				throw redirect(302, '/check-email');
			}
		}
	}

	// No code provided - redirect to login
	throw redirect(302, '/auth/login');
};
