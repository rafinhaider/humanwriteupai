/**
 * /auth/login - User Login
 * 
 * Supabase Auth handles:
 * - Password verification (NEVER verify passwords ourselves)
 * - Session management
 * - OAuth flows
 * 
 * OPTION A Behavior:
 * - Users can log in even if email is not verified
 * - Unverified users are redirected to /check-email for protected routes
 */

import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { PUBLIC_SITE_URL } from '$env/static/public';
import { ensureUserInDatabase } from '$lib/server/user-sync';

export const load: PageServerLoad = async ({ locals, url }) => {
	// If user is already logged in, redirect appropriately
	if (locals.user) {
		if (locals.user.isEmailVerified) {
			const redirectTo = url.searchParams.get('redirect') || '/account';
			throw redirect(303, redirectTo);
		} else {
			// Logged in but not verified - send to check-email
			throw redirect(303, '/check-email');
		}
	}

	// Get error from URL (e.g., from OAuth callback)
	const error = url.searchParams.get('error');
	const errorDescription = url.searchParams.get('error_description');

	return {
		redirect: url.searchParams.get('redirect') || '/account',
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
			return fail(400, {
				error: 'Invalid email or password',
				email
			});
		}

		// Login successful
		if (data.user) {
			// Sync user to database (ensures User record exists)
			// This is a fallback for users who registered before the sync was added
			try {
				if (data.user.email) {
					await ensureUserInDatabase(data.user.id, data.user.email);
				}
			} catch (syncError) {
				console.error('[Auth] Failed to sync user to database:', syncError);
				// Continue anyway - login was successful
			}

			// Check if email is verified
			const isVerified = data.user.email_confirmed_at !== null;
			
			if (isVerified) {
				// Verified user - redirect to intended destination
				const redirectTo = url.searchParams.get('redirect') || '/account';
				throw redirect(303, redirectTo);
			} else {
				// OPTION A: Unverified users are redirected to check-email
				throw redirect(303, '/check-email');
			}
		}

		// Fallback redirect
		throw redirect(303, '/account');
	},

	google: async ({ locals, url }) => {
		// Initiate Google OAuth flow
		// Use /account as default destination (matches callback route default)
		const redirectTo = url.searchParams.get('redirect') || '/account';
		
		const { data, error } = await locals.supabase.auth.signInWithOAuth({
			provider: 'google',
			options: {
				// Use 'next' param which the callback route expects
				redirectTo: `${PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(redirectTo)}`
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
