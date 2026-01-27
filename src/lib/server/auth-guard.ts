/**
 * Auth Guard - Server-side authentication and verification checks for API routes
 * 
 * Centralized helper functions for API route protection.
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for AI tools, billing, and protected operations.
 * Google OAuth users are verified by default.
 * 
 * IMPORTANT: These guards are for API routes (+server.ts) that return JSON.
 * For page routes, use auth.ts which throws redirects.
 * 
 * Response Codes:
 * - 401: Not authenticated (user should login)
 * - 403: Authenticated but not verified (user should verify email)
 */

import { json } from '@sveltejs/kit';

/**
 * Check if user is authenticated.
 * Returns a 401 response if not authenticated.
 * 
 * UI should redirect to: /auth/login?next=...
 */
export function requireAuth(locals: App.Locals): Response | null {
	if (!locals.user) {
		return json(
			{ 
				error: true, 
				code: 'AUTH_REQUIRED',
				message: 'Please sign in to continue.',
				redirect: '/auth/login'
			},
			{ status: 401 }
		);
	}
	return null;
}

/**
 * Check if user's email is verified.
 * Returns a 403 response if not verified.
 * 
 * Note: Always call requireAuth() first or use requireVerifiedUser()
 * 
 * UI should redirect to: /auth/verify?next=...
 */
export function requireEmailVerified(locals: App.Locals): Response | null {
	if (!locals.user) {
		return json(
			{ 
				error: true, 
				code: 'AUTH_REQUIRED',
				message: 'Please sign in to continue.',
				redirect: '/auth/login'
			},
			{ status: 401 }
		);
	}
	
	if (!locals.user.isEmailVerified) {
		return json(
			{ 
				error: true, 
				code: 'EMAIL_NOT_VERIFIED',
				message: 'Please verify your email to continue.',
				redirect: '/auth/verify'
			},
			{ status: 403 }
		);
	}
	
	return null;
}

/**
 * Combined check for authentication AND email verification.
 * Use this for protected endpoints that require both.
 * 
 * Returns:
 * - 401 if not logged in
 * - 403 if logged in but not verified
 * - null if both checks pass
 */
export function requireVerifiedUser(locals: App.Locals): Response | null {
	const authError = requireAuth(locals);
	if (authError) return authError;
	
	return requireEmailVerified(locals);
}
