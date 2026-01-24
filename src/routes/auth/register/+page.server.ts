/**
 * /auth/register - User Registration
 * 
 * Supabase Auth handles:
 * - User creation
 * - Password hashing (NEVER hash passwords ourselves)
 * - Email verification email sending
 * 
 * OPTION A Behavior:
 * - Users can log in immediately after registration
 * - Users are RESTRICTED until email is verified
 * - Unverified users can use AI tools as GUESTS
 */

import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { PUBLIC_SITE_URL } from '$env/static/public';
import { ensureUserInDatabase } from '$lib/server/user-sync';

export const load: PageServerLoad = async ({ locals, url }) => {
	// If user is already logged in, redirect appropriately
	if (locals.user) {
		if (locals.user.isEmailVerified) {
			const redirectTo = url.searchParams.get('redirect') || '/dashboard';
			throw redirect(302, redirectTo);
		} else {
			// Logged in but not verified - send to check-email
			throw redirect(302, '/check-email');
		}
	}

	return {
		redirect: url.searchParams.get('redirect') || '/dashboard'
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const formData = await request.formData();
		const email = (formData.get('email') as string)?.toLowerCase().trim();
		const password = formData.get('password') as string;
		const confirmPassword = formData.get('confirmPassword') as string;

		// Validate inputs
		if (!email || !password) {
			return fail(400, {
				error: 'Email and password are required',
				email
			});
		}

		// Validate email format
		const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		if (!emailRegex.test(email)) {
			return fail(400, {
				error: 'Invalid email format',
				email
			});
		}

		// Validate password strength
		if (password.length < 8) {
			return fail(400, {
				error: 'Password must be at least 8 characters',
				email
			});
		}

		// Validate passwords match
		if (password !== confirmPassword) {
			return fail(400, {
				error: 'Passwords do not match',
				email
			});
		}

		// Sign up with Supabase Auth
		// Supabase handles password hashing and email verification
		const { data, error } = await locals.supabase.auth.signUp({
			email,
			password,
			options: {
				emailRedirectTo: `${PUBLIC_SITE_URL}/auth/callback`
			}
		});

		if (error) {
			console.error('[Auth] Registration error:', error.message);
			
			// Handle specific error cases
			if (error.message.includes('already registered')) {
				return fail(400, {
					error: 'An account with this email already exists',
					email
				});
			}
			
			return fail(400, {
				error: error.message || 'Failed to create account. Please try again.',
				email
			});
		}

		// User created successfully
		// OPTION A: User can log in immediately, but is restricted until verified
		if (data.user) {
			// Sync user to database (creates User record with Supabase user ID)
			try {
				await ensureUserInDatabase(data.user.id, email);
			} catch (syncError) {
				console.error('[Auth] Failed to sync user to database:', syncError);
				// Don't fail registration if sync fails - user can still use the app
				// The sync will be retried on next login or callback
			}
			
			// Redirect to check-email page to prompt verification
			throw redirect(302, '/check-email');
		}

		// Fallback redirect
		const redirectTo = url.searchParams.get('redirect') || '/check-email';
		throw redirect(302, redirectTo);
	}
};
