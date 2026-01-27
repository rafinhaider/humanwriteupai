/**
 * /auth/verify - Email Verification Page
 * 
 * This page handles two scenarios:
 * 1. Just registered (no session yet) - show "check your inbox" message
 * 2. Logged in but unverified - show verify prompt with resend option
 * 
 * Access Control:
 * - registered=1 param → allow without session (just registered)
 * - No session and no registered param → redirect to login
 * - Already verified → redirect to destination
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { PUBLIC_SITE_URL } from '$env/static/public';
import { getSafeRedirectDestination } from '$lib/server/auth';

// Rate limit tracking (in-memory, will reset on server restart)
const resendAttempts = new Map<string, number>();
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

export const load: PageServerLoad = async ({ locals, url }) => {
	// Check if this is a fresh registration (no session yet)
	const justRegistered = url.searchParams.get('registered') === '1';
	const emailFromParam = url.searchParams.get('email');
	const next = url.searchParams.get('next') || '/dashboard';

	console.log('[Auth Verify] Load:', { 
		justRegistered, 
		emailFromParam, 
		hasUser: !!locals.user,
		isVerified: locals.user?.isEmailVerified 
	});

	// If user is logged in and verified, redirect to destination
	if (locals.user?.isEmailVerified) {
		console.log('[Auth Verify] User verified, redirecting to destination');
		const destination = getSafeRedirectDestination(url, '/dashboard');
		throw redirect(303, destination);
	}

	// If user is logged in but not verified, show verify page
	if (locals.user) {
		console.log('[Auth Verify] User logged in but not verified, showing verify page');
		return {
			email: locals.user.email,
			next,
			justRegistered: false,
			hasSession: true
		};
	}

	// No session - check if coming from registration
	if (justRegistered || emailFromParam) {
		// Allow access for fresh registrations or when email is provided
		console.log('[Auth Verify] No session, showing verify page for:', emailFromParam);
		return {
			email: emailFromParam || 'your email',
			next,
			justRegistered: true,
			hasSession: false
		};
	}

	// No session and not from registration - redirect to login
	console.log('[Auth Verify] No session and no email, redirecting to login');
	const loginUrl = next 
		? `/auth/login?next=${encodeURIComponent(next)}`
		: '/auth/login';
	throw redirect(303, loginUrl);
};

export const actions: Actions = {
	resend: async ({ locals, url }) => {
		// Resend requires an active session (user must be logged in)
		if (!locals.user) {
			const next = url.searchParams.get('next');
			const loginUrl = next 
				? `/auth/login?next=${encodeURIComponent(next)}`
				: '/auth/login';
			throw redirect(303, loginUrl);
		}

		// If already verified, no need to resend
		if (locals.user.isEmailVerified) {
			const destination = getSafeRedirectDestination(url, '/dashboard');
			throw redirect(303, destination);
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

		// Preserve user intent for the callback
		const next = url.searchParams.get('next') || '/dashboard';

		// Send verification email via Supabase
		const { error } = await locals.supabase.auth.resend({
			type: 'signup',
			email: locals.user.email,
			options: {
				emailRedirectTo: `${PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`
			}
		});

		if (error) {
			console.error('[Auth Verify] Resend error:', error.message);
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
		throw redirect(303, '/');
	}
};
