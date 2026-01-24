/**
 * Auth Guard - Server-side authentication and verification checks
 * 
 * Centralized helper functions for API route protection.
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for AI tools, billing, and protected operations.
 * Google OAuth users are verified by default.
 * 
 * IMPORTANT: Guest access has been removed. All AI tool APIs require:
 * 1. Authentication (logged in)
 * 2. Email verification
 */

import { json } from '@sveltejs/kit';

/**
 * Check if user is authenticated
 * Returns a 401 response if not authenticated
 */
export function requireAuth(locals: App.Locals): Response | null {
	if (!locals.user) {
		return json(
			{ error: true, message: 'Please sign in to continue.' },
			{ status: 401 }
		);
	}
	return null;
}

/**
 * Check if user's email is verified
 * Returns a 403 response if not verified
 * 
 * Note: Always call requireAuth() first
 */
export function requireEmailVerified(locals: App.Locals): Response | null {
	if (!locals.user) {
		return json(
			{ error: true, message: 'Please sign in to continue.' },
			{ status: 401 }
		);
	}
	
	if (!locals.user.isEmailVerified) {
		return json(
			{ error: true, message: 'Please verify your email to use our AI tools.' },
			{ status: 403 }
		);
	}
	
	return null;
}

/**
 * Combined check for authentication AND email verification
 * Use this for AI tool endpoints that require both
 */
export function requireVerifiedUser(locals: App.Locals): Response | null {
	const authError = requireAuth(locals);
	if (authError) return authError;
	
	return requireEmailVerified(locals);
}
