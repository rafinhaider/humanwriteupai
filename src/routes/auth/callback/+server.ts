/**
 * /auth/callback - Auth Callback Handler
 * 
 * Purpose: Convert OAuth/email link return into a real session.
 * 
 * Handles:
 * - OAuth (Google) callback - exchanges code for session
 * - Email verification link clicks - exchanges code for session
 * - Password reset confirmation
 * 
 * Flow:
 * 1. Read auth params from URL
 * 2. Exchange code for session (sets cookies)
 * 3. If session exists → run DB sync (User upsert)
 * 4. Check verification state
 * 5. Redirect:
 *    - verified → redirect to next destination (or /dashboard)
 *    - not verified → redirect to /auth/verify?next=...
 * 
 * DB Sync Rule:
 * - Only run DB sync AFTER a session exists
 * - On first sync: create Prisma User with role = USER, planId = Free (null)
 * 
 * SECURITY:
 * - Validates redirect URLs to prevent open redirect vulnerabilities
 * - Uses 303 redirects (POST-to-GET pattern) as per Supabase SSR requirements
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Google OAuth users are always treated as verified.
 */

import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createServerSupabaseClient, isEmailVerified } from '$lib/supabase/server';
import { ensureUserInDatabase } from '$lib/server/user-sync';

/**
 * Validate that a redirect path is safe (internal only).
 * Prevents open redirect vulnerabilities.
 */
function getSafeRedirectPath(path: string | null, fallback: string = '/dashboard'): string {
	if (!path) return fallback;
	
	// Must start with / and not be a protocol-relative URL (//)
	if (!path.startsWith('/') || path.startsWith('//')) {
		return fallback;
	}
	
	return path;
}

export const GET: RequestHandler = async (event) => {
	const { url } = event;
	
	// Read auth params from URL
	const code = url.searchParams.get('code');
	const next = url.searchParams.get('next');
	const error = url.searchParams.get('error');
	const errorDescription = url.searchParams.get('error_description');

	// Handle error from OAuth provider
	if (error) {
		console.error('[Auth Callback] OAuth error:', error, errorDescription);
		const errorMessage = encodeURIComponent(errorDescription || error || 'Authentication failed');
		// Preserve intent even on error
		const nextParam = next ? `&next=${encodeURIComponent(next)}` : '';
		throw redirect(303, `/auth/login?error=${errorMessage}${nextParam}`);
	}

	// No code provided - redirect to login
	if (!code) {
		const nextParam = next ? `?next=${encodeURIComponent(next)}` : '';
		throw redirect(303, `/auth/login${nextParam}`);
	}

	// Create a fresh Supabase client for this request
	// This ensures cookies set by exchangeCodeForSession are properly attached to the response
	const supabase = createServerSupabaseClient(event);

	// Exchange the OAuth/verification code for a session
	const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

	if (exchangeError) {
		console.error('[Auth Callback] Code exchange error:', exchangeError.message);
		const nextParam = next ? `&next=${encodeURIComponent(next)}` : '';
		
		// Handle specific PKCE/flow state errors
		const errorLower = exchangeError.message.toLowerCase();
		if (errorLower.includes('flow state') || errorLower.includes('pkce') || errorLower.includes('code verifier')) {
			// This happens when user opens verification link in a different browser
			// or cookies were cleared. They can try logging in since the email may already be verified.
			const friendlyError = 'Verification link expired or opened in wrong browser. Please try signing in - your email may already be verified.';
			throw redirect(303, `/auth/login?error=${encodeURIComponent(friendlyError)}${nextParam}`);
		}
		
		throw redirect(303, `/auth/login?error=${encodeURIComponent(exchangeError.message)}${nextParam}`);
	}

	if (!data.user) {
		console.error('[Auth Callback] No user returned from code exchange');
		const nextParam = next ? `&next=${encodeURIComponent(next)}` : '';
		throw redirect(303, `/auth/login?error=no_user${nextParam}`);
	}

	// Session exists - now run DB sync
	// This creates the Prisma User record if it doesn't exist
	// On first sync: creates user with default role (USER) and no plan (free tier)
	try {
		if (data.user.email) {
			await ensureUserInDatabase(data.user.id, data.user.email);
		}
	} catch (syncError) {
		console.error('[Auth Callback] Failed to sync user to database:', syncError);
		// Continue anyway - auth was successful, user sync failure is not critical
		// The hooks.server.ts will retry sync on next request
	}

	// Check verification status
	// Google OAuth users are always treated as verified
	const userIsVerified = isEmailVerified(data.user);

	if (!userIsVerified) {
		// Unverified email user - redirect to verify page with intent preserved
		const verifyUrl = next 
			? `/auth/verify?next=${encodeURIComponent(next)}`
			: '/auth/verify';
		throw redirect(303, verifyUrl);
	}

	// Verified user - redirect to safe destination
	const safePath = getSafeRedirectPath(next);
	throw redirect(303, safePath);
};
