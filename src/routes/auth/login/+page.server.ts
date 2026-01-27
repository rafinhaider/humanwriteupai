/**
 * /auth/login - User Login
 * 
 * Login Flow:
 * 1. User enters email + password
 * 2. App calls Supabase signInWithPassword
 * 3. On success: session cookie set
 * 4. On next server request: check verification state
 *    - If verified → DB sync + allow access
 *    - If not verified → redirect to /auth/verify?next=...
 * 
 * Google OAuth Flow:
 * 1. User clicks "Continue with Google"
 * 2. App initiates Supabase OAuth with redirectTo = /auth/callback?next=...
 * 3. Google completes auth → returns to callback
 * 4. Callback handles session + DB sync + redirect
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Intent preservation: Always use next= parameter for redirects.
 */

import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { PUBLIC_SITE_URL } from '$env/static/public';
import { getSafeRedirectDestination } from '$lib/server/auth';
import { ensureUserInDatabase } from '$lib/server/user-sync';

export const load: PageServerLoad = async ({ locals, url }) => {
	// If user is already logged in, redirect appropriately
	if (locals.user) {
		const destination = getSafeRedirectDestination(url, '/dashboard');
		
		if (locals.user.isEmailVerified) {
			// Verified user - redirect to destination
			throw redirect(303, destination);
		} else {
			// Logged in but not verified - send to verify page with intent
			const next = url.searchParams.get('next');
			const verifyUrl = next 
				? `/auth/verify?next=${encodeURIComponent(next)}`
				: '/auth/verify';
			throw redirect(303, verifyUrl);
		}
	}

	// Get error from URL (e.g., from OAuth callback)
	const error = url.searchParams.get('error');
	const errorDescription = url.searchParams.get('error_description');

	return {
		// Pass next parameter to the page for form links and redirects
		next: url.searchParams.get('next') || '/dashboard',
		oauthError: errorDescription || error || null
	};
};

export const actions: Actions = {
	login: async ({ request, locals, url }) => {
		const formData = await request.formData();
		const email = (formData.get('email') as string)?.toLowerCase().trim();
		const password = formData.get('password') as string;

		// Validate inputs
		if (!email || !password) {
			return fail(400, {
				error: 'Email and password are required',
				email
			});
		}

		// Sign in with Supabase Auth
		const { data, error } = await locals.supabase.auth.signInWithPassword({
			email,
			password
		});

		if (error) {
			console.error('[Auth] Login error:', error.message);
			
			// Check for specific error types
			const errorLower = error.message.toLowerCase();
			
			// Handle email not confirmed error
			if (errorLower.includes('email not confirmed') || errorLower.includes('not confirmed')) {
				// User exists but email not verified - redirect to verify page
				const next = url.searchParams.get('next');
				const verifyUrl = next 
					? `/auth/verify?next=${encodeURIComponent(next)}&email=${encodeURIComponent(email)}&registered=1`
					: `/auth/verify?email=${encodeURIComponent(email)}&registered=1`;
				throw redirect(303, verifyUrl);
			}
			
			// Generic error - could be wrong password or user doesn't exist
			return fail(400, {
				error: 'Invalid email or password',
				email
			});
		}

		// Login successful - session cookie is automatically set by Supabase
		if (data.user) {
			// Check verification status
			const isVerified = data.user.email_confirmed_at !== null;
			
			// Preserve user intent
			const destination = getSafeRedirectDestination(url, '/dashboard');
			
			if (isVerified) {
				// Verified user - sync to database and redirect to destination
				try {
					if (data.user.email) {
						await ensureUserInDatabase(data.user.id, data.user.email);
					}
				} catch (syncError) {
					console.error('[Auth] Failed to sync user to database:', syncError);
					// Continue anyway - login was successful
				}
				
				throw redirect(303, destination);
			} else {
				// Unverified user - redirect to verify page with intent preserved
				const next = url.searchParams.get('next');
				const verifyUrl = next 
					? `/auth/verify?next=${encodeURIComponent(next)}`
					: '/auth/verify';
				throw redirect(303, verifyUrl);
			}
		}

		// Fallback redirect (shouldn't reach here)
		throw redirect(303, getSafeRedirectDestination(url, '/dashboard'));
	},

	google: async ({ locals, url }) => {
		// Preserve user intent for the callback
		const next = url.searchParams.get('next') || '/dashboard';
		
		// Initiate Google OAuth flow
		const { data, error } = await locals.supabase.auth.signInWithOAuth({
			provider: 'google',
			options: {
				// Callback will handle DB sync and final redirect
				redirectTo: `${PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`
			}
		});

		if (error) {
			console.error('[Auth] Google OAuth error:', error.message);
			return fail(400, {
				error: 'Failed to initiate Google sign-in. Please try again.'
			});
		}

		if (data.url) {
			throw redirect(302, data.url);
		}

		return fail(400, {
			error: 'Failed to initiate Google sign-in. Please try again.'
		});
	}
};
