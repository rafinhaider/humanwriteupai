/**
 * /auth/register - User Registration
 * 
 * Signup Flow:
 * 1. User enters email, password, confirm password
 * 2. App validates password (8+ chars, 1 uppercase, 1 number)
 * 3. App calls Supabase signUp with emailRedirectTo = /auth/callback
 * 4. Supabase creates auth user and sends verification email
 * 5. Redirect to /auth/verify to show "Check your inbox" message
 * 6. User clicks email link → lands on /auth/callback
 * 7. Callback exchanges code → session → DB sync → redirect
 * 
 * IMPORTANT:
 * - Supabase Auth handles password hashing (NEVER hash passwords ourselves)
 * - DB sync ONLY happens in /auth/callback after session is created
 * - No Prisma User record is created here
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { PUBLIC_SITE_URL } from '$env/static/public';
import { getSafeRedirectDestination } from '$lib/server/auth';

// Password validation regex patterns
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_HAS_UPPERCASE = /[A-Z]/;
const PASSWORD_HAS_NUMBER = /[0-9]/;

/**
 * Validate password strength per specification:
 * - Minimum 8 characters
 * - At least 1 uppercase letter
 * - At least 1 number
 */
function validatePassword(password: string): { valid: boolean; error?: string } {
	if (password.length < PASSWORD_MIN_LENGTH) {
		return { valid: false, error: 'Password must be at least 8 characters' };
	}
	
	if (!PASSWORD_HAS_UPPERCASE.test(password)) {
		return { valid: false, error: 'Password must contain at least one uppercase letter' };
	}
	
	if (!PASSWORD_HAS_NUMBER.test(password)) {
		return { valid: false, error: 'Password must contain at least one number' };
	}
	
	return { valid: true };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	// If user is already logged in and verified, redirect to destination
	if (locals.user) {
		if (locals.user.isEmailVerified) {
			const destination = getSafeRedirectDestination(url, '/dashboard');
			throw redirect(303, destination);
		}
		// Note: We don't redirect unverified users here because they might be 
		// coming back to register page. The form action will handle the redirect.
	}

	return {
		// Pass next parameter to the page for form links
		next: url.searchParams.get('next') || '/dashboard'
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const formData = await request.formData();
		const email = (formData.get('email') as string)?.toLowerCase().trim();
		const password = formData.get('password') as string;
		const confirmPassword = formData.get('confirmPassword') as string;

		// Validate required inputs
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

		// Validate password strength (before calling Supabase)
		const passwordValidation = validatePassword(password);
		if (!passwordValidation.valid) {
			return fail(400, {
				error: passwordValidation.error,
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

		// Preserve user intent for the callback redirect
		const next = url.searchParams.get('next') || '/dashboard';

		// Sign up with Supabase Auth
		// Supabase handles password hashing and sends verification email
		const { data, error } = await locals.supabase.auth.signUp({
			email,
			password,
			options: {
				// After email verification, redirect to callback with intent preserved
				emailRedirectTo: `${PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`
			}
		});

		if (error) {
			console.error('[Auth] Registration error:', error.message);
			
			// Handle specific error cases
			const errorLower = error.message.toLowerCase();
			
			if (errorLower.includes('already registered') || errorLower.includes('user already registered')) {
				// User exists - they should login or verify their email
				// Redirect to verify page with their email so they can request a new verification link
				console.log('[Auth] User already exists, redirecting to verify:', email);
				const verifyUrl = `/auth/verify?email=${encodeURIComponent(email)}&registered=1${next && next !== '/dashboard' ? `&next=${encodeURIComponent(next)}` : ''}`;
				throw redirect(303, verifyUrl);
			}
			
			return fail(400, {
				error: error.message || 'Failed to create account. Please try again.',
				email
			});
		}

		// User created in Supabase Auth
		// NOTE: We do NOT sync to Prisma here - that happens in /auth/callback after verification
		
		if (data.user) {
			// Check if Supabase auto-confirmed the email (shouldn't happen with email verification enabled)
			const isAutoVerified = data.user.email_confirmed_at !== null;
			
			if (isAutoVerified) {
				// Edge case: email was auto-confirmed (unusual config)
				// Session should already be set, redirect to callback to handle DB sync
				throw redirect(303, `/auth/callback?next=${encodeURIComponent(next)}`);
			}
		}

		// Normal flow: verification email sent
		// Redirect to verify page with intent preserved and email for display
		// The verify page will show "Check your inbox" message
		console.log('[Auth] Registration successful, redirecting to verify page for:', email);
		
		const verifyUrl = `/auth/verify?registered=1&email=${encodeURIComponent(email)}${next && next !== '/dashboard' ? `&next=${encodeURIComponent(next)}` : ''}`;
		throw redirect(303, verifyUrl);
	}
};
