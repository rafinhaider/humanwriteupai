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
 */

import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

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
 * @throws Redirect to /auth/login if not authenticated
 */
export function requireAuth(event: RequestEvent): asserts event is RequestEvent & { locals: { user: NonNullable<App.Locals['user']> } } {
	if (!event.locals.user) {
		const redirectTo = encodeURIComponent(event.url.pathname + event.url.search);
		throw redirect(303, `/auth/login?redirect=${redirectTo}`);
	}
}

/**
 * Require authenticated AND email-verified user for protected routes.
 * Throws redirect to login page if not authenticated, or to check-email if not verified.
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
 * @throws Redirect to /auth/login if not authenticated
 * @throws Redirect to /check-email if email not verified
 */
export function requireVerifiedAuth(event: RequestEvent): asserts event is RequestEvent & { locals: { user: NonNullable<App.Locals['user']> & { isEmailVerified: true } } } {
	// First check authentication
	if (!event.locals.user) {
		const redirectTo = encodeURIComponent(event.url.pathname + event.url.search);
		throw redirect(303, `/auth/login?redirect=${redirectTo}`);
	}
	
	// Then check email verification
	if (!event.locals.user.isEmailVerified) {
		throw redirect(303, '/check-email');
	}
}

/**
 * Redirect authenticated users away from auth pages (login, register).
 * Use this in login/register pages to redirect already-logged-in users.
 * 
 * @param event - SvelteKit RequestEvent
 * @param destination - Where to redirect (default: '/')
 * @throws Redirect if user is already authenticated
 */
export function redirectIfAuthenticated(event: RequestEvent, destination: string = '/'): void {
	if (event.locals.user) {
		// Check for redirect parameter
		const redirectTo = event.url.searchParams.get('redirect');
		throw redirect(303, redirectTo || destination);
	}
}
