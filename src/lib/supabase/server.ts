/**
 * Supabase Server Client (Server-Only)
 * 
 * This module provides server-side Supabase clients for use in:
 * - hooks.server.ts
 * - +page.server.ts / +layout.server.ts
 * - API routes (+server.ts)
 * 
 * IMPORTANT:
 * - SUPABASE_SERVICE_ROLE_KEY is used here but NEVER exposed to client
 * - All auth operations should use the session-aware client
 * - Admin operations (e.g., user management) use the admin client
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import type { RequestEvent } from '@sveltejs/kit';

/**
 * Create a Supabase client for server-side usage with cookie-based session management.
 * This client respects RLS policies and uses the user's session.
 * 
 * IMPORTANT: Pass the full RequestEvent (not just cookies) to ensure proper cookie
 * handling for exchangeCodeForSession() and other auth operations that need to set cookies.
 * 
 * @param event - SvelteKit RequestEvent for full cookie read/write access
 */
export function createServerSupabaseClient(event: RequestEvent) {
	return createServerClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
		cookies: {
			getAll() {
				return event.cookies.getAll();
			},
			setAll(cookiesToSet) {
				cookiesToSet.forEach(({ name, value, options }) => {
					event.cookies.set(name, value, {
						...options,
						path: options?.path ?? '/'
					});
				});
			}
		}
	});
}

/**
 * Create a Supabase admin client with service role key.
 * This client bypasses RLS - use with caution!
 * 
 * Use cases:
 * - Server-side user management
 * - Operations that need to bypass RLS
 * 
 * NEVER expose this to the client.
 */
export function createAdminClient() {
	return createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
		auth: {
			autoRefreshToken: false,
			persistSession: false
		}
	});
}

/**
 * Check if a user's email is verified.
 * 
 * Returns true if:
 * - email_confirmed_at is not null (email verified)
 * - OR user signed in via OAuth (Google users are always verified)
 * 
 * @param user - Supabase user object
 */
export function isEmailVerified(user: { email_confirmed_at?: string | null; app_metadata?: { provider?: string; providers?: string[] } } | null): boolean {
	if (!user) return false;
	
	// Check if email is confirmed
	if (user.email_confirmed_at) {
		return true;
	}
	
	// Google OAuth users are always considered verified
	const provider = user.app_metadata?.provider;
	const providers = user.app_metadata?.providers || [];
	
	if (provider === 'google' || providers.includes('google')) {
		return true;
	}
	
	return false;
}

/**
 * Helper type for Supabase user with auth metadata
 */
export type SupabaseAuthUser = {
	id: string;
	email: string | undefined;
	email_confirmed_at: string | null;
	app_metadata: {
		provider?: string;
		providers?: string[];
	};
	user_metadata: Record<string, unknown>;
};
