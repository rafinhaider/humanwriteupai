/**
 * Auth Utilities for Route Protection
 * 
 * Provides redirect-based authentication guards for protected page routes.
 * 
 * IMPORTANT:
 * - Use these helpers in +page.server.ts and +layout.server.ts for page routes
 * - For API routes (+server.ts), use auth-guard.ts which returns JSON responses
 * - event.locals.user is already verified via getUser() in hooks.server.ts
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * 
 * Intent Preservation:
 * - Always use next= parameter to preserve where the user was going
 * - Never drop intent during redirects
 */

import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

/**
 * Build a safe redirect URL preserving the user's intent via next= parameter.
 * 
 * @param basePath - The auth page to redirect to (e.g., '/auth/login')
 * @param event - SvelteKit RequestEvent to extract current URL
 * @returns Full redirect path with next= parameter
 */
function buildAuthRedirect(basePath: string, event: RequestEvent): string {
	const currentPath = event.url.pathname + event.url.search;
	// Only add next= if there's a meaningful destination (not just '/')
	if (currentPath && currentPath !== '/') {
		return `${basePath}?next=${encodeURIComponent(currentPath)}`;
	}
	return basePath;
}

/**
 * Require authenticated user for protected routes.
 * Throws redirect to login page if user is not authenticated.
 * 
 * Usage in +page.server.ts or +layout.server.ts:
 * ```ts
 * export const load = async (event) => {
 *   requireAuth(event);
 *   // ... rest of load function
 * };
 * ```
 * 
 * @param event - SvelteKit RequestEvent
 * @throws Redirect to /auth/login?next=... if not authenticated
 */
export function requireAuth(event: RequestEvent): asserts event is RequestEvent & { locals: { user: NonNullable<App.Locals['user']> } } {
	if (!event.locals.user) {
		throw redirect(303, buildAuthRedirect('/auth/login', event));
	}
}

/**
 * Require authenticated AND email-verified user for protected routes.
 * Throws redirect to login page if not authenticated, or to verify page if not verified.
 * 
 * Usage in +page.server.ts or +layout.server.ts:
 * ```ts
 * export const load = async (event) => {
 *   requireVerifiedAuth(event);
 *   // event.locals.user is now guaranteed to be non-null and verified
 *   // ... rest of load function
 * };
 * ```
 * 
 * @param event - SvelteKit RequestEvent
 * @throws Redirect to /auth/login?next=... if not authenticated
 * @throws Redirect to /auth/verify?next=... if email not verified
 */
export function requireVerifiedAuth(event: RequestEvent): asserts event is RequestEvent & { locals: { user: NonNullable<App.Locals['user']> & { isEmailVerified: true } } } {
	// First check authentication
	if (!event.locals.user) {
		throw redirect(303, buildAuthRedirect('/auth/login', event));
	}
	
	// Then check email verification
	if (!event.locals.user.isEmailVerified) {
		throw redirect(303, buildAuthRedirect('/auth/verify', event));
	}
}

/**
 * Redirect authenticated users away from auth pages (login, register).
 * Use this in login/register pages to redirect already-logged-in users.
 * 
 * @param event - SvelteKit RequestEvent
 * @param destination - Fallback destination if no next= param (default: '/dashboard')
 * @throws Redirect if user is already authenticated
 */
export function redirectIfAuthenticated(event: RequestEvent, destination: string = '/dashboard'): void {
	if (event.locals.user) {
		// Check for next parameter (intent preservation)
		const next = event.url.searchParams.get('next');
		throw redirect(303, next || destination);
	}
}

/**
 * Get the safe redirect destination from URL parameters.
 * Validates that the redirect is internal to prevent open redirect attacks.
 * 
 * @param url - URL object containing search params
 * @param fallback - Fallback destination (default: '/dashboard')
 * @returns Safe redirect path
 */
export function getSafeRedirectDestination(url: URL, fallback: string = '/dashboard'): string {
	const next = url.searchParams.get('next');
	
	if (!next) return fallback;
	
	// Must start with / and not be a protocol-relative URL (//)
	if (!next.startsWith('/') || next.startsWith('//')) {
		return fallback;
	}
	
	return next;
}
