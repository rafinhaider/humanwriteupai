/**
 * /check-email - Email Verification Prompt
 * 
 * This page is shown to users who are logged in but have not verified their email.
 * 
 * Features:
 * - Shows user's email address
 * - Allows resending verification email
 * - Rate limits resend requests (1 per 60 seconds)
 * - Redirects verified users to dashboard
 * - Redirects logged-out users to login
 * 
 * Supabase Auth handles email verification entirely.
 */

import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { PUBLIC_SITE_URL } from '$env/static/public';

// Rate limit tracking (in-memory, will reset on server restart)
// In production, consider using Redis or a database for persistence
const resendAttempts = new Map<string, number>();
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

export const load: PageServerLoad = async ({ locals }) => {
	// If not logged in, redirect to login
	if (!locals.user) {
		throw redirect(302, '/auth/login');
	}

	// If already verified, redirect to dashboard
	if (locals.user.isEmailVerified) {
		throw redirect(302, '/dashboard');
	}

	return {
		email: locals.user.email
	};
};

export const actions: Actions = {
	resend: async ({ locals }) => {
		// Require authentication
		if (!locals.user) {
			throw redirect(302, '/auth/login');
		}

		// If already verified, no need to resend
		if (locals.user.isEmailVerified) {
			throw redirect(302, '/dashboard');
		}

		const userId = locals.user.id;
		const now = Date.now();

		// Check rate limit
		const lastAttempt = resendAttempts.get(userId);
		if (lastAttempt && now - lastAttempt < RESEND_COOLDOWN_MS) {
			const remainingSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - lastAttempt)) / 1000);
			return fail(429, {
				error: `Please wait ${remainingSeconds} seconds before requesting another verification email.`,
				success: false
			});
		}

		// Send verification email via Supabase
		const { error } = await locals.supabase.auth.resend({
			type: 'signup',
			email: locals.user.email,
			options: {
				emailRedirectTo: `${PUBLIC_SITE_URL}/auth/callback`
			}
		});

		if (error) {
			console.error('[Check Email] Resend error:', error.message);
			return fail(500, {
				error: 'Failed to send verification email. Please try again later.',
				success: false
			});
		}

		// Record successful attempt for rate limiting
		resendAttempts.set(userId, now);

		return {
			success: true,
			message: 'Verification email sent! Please check your inbox.'
		};
	},

	logout: async ({ locals }) => {
		await locals.supabase.auth.signOut();
		throw redirect(302, '/');
	}
};
