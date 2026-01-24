/**
 * Auth Guard - Server-side authentication and verification checks
 * 
 * Centralized helper functions for API route protection.
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for billing and protected operations.
 * Google OAuth users are verified by default.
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
			{ error: true, message: 'Please verify your email to continue.' },
			{ status: 403 }
		);
	}
	
	return null;
}

/**
 * Check if user should be treated as a guest for AI tools
 * 
 * Returns true (treat as guest) if:
 * - User is not logged in
 * - User is logged in but NOT verified (OPTION A behavior)
 * 
 * This ensures unverified users get guest limits and no history tracking.
 */
export function shouldTreatAsGuest(locals: App.Locals): boolean {
	// Not logged in = guest
	if (!locals.user) {
		return true;
	}
	
	// Logged in but NOT verified = treat as guest (OPTION A)
	if (!locals.user.isEmailVerified) {
		return true;
	}
	
	// Verified user = not a guest
	return false;
}

/**
 * Get the effective user identifier for usage tracking
 * 
 * For guests and unverified users: uses fingerprint (guest limits)
 * For verified users: uses user ID (user limits)
 */
export function getEffectiveIdentifier(locals: App.Locals): {
	userId: string | undefined;
	fingerprint: string | undefined;
	isGuest: boolean;
} {
	const isGuest = shouldTreatAsGuest(locals);
	
	if (isGuest) {
		// Guest or unverified: use fingerprint for tracking
		return {
			userId: undefined,
			fingerprint: locals.fingerprint || undefined,
			isGuest: true
		};
	}
	
	// Verified user: use user ID
	return {
		userId: locals.user!.id,
		fingerprint: undefined,
		isGuest: false
	};
}
