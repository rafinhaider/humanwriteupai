/**
 * SvelteKit App Type Declarations
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for AI tools and full access.
 * Google OAuth users are verified by default.
 * Guest access has been removed - authentication is required for AI tools.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			/**
			 * The authenticated user from Supabase Auth.
			 * null if not logged in.
			 * 
			 * Note: isEmailVerified determines access level:
			 * - true: Full access (AI tools, dashboard, billing, history)
			 * - false: No access to AI tools, no billing access
			 */
			user: {
				/** Supabase user ID - used as FK in Prisma */
				id: string;
				/** User's email address */
				email: string;
				/** 
				 * Email verification status.
				 * true if:
				 * - email_confirmed_at is not null
				 * - OR user signed in via Google OAuth
				 */
				isEmailVerified: boolean;
			} | null;
			
			/**
			 * Fingerprint for rate limiting (SHA-256 hash of IP + User-Agent).
			 * Used for rate limiting purposes.
			 */
			fingerprint: string | null;
			
			/**
			 * Client IP address for rate limiting.
			 */
			ip: string;
			
			/**
			 * Server-side Supabase client with cookie-based session management.
			 * Use this for all auth operations in server-side code.
			 */
			supabase: SupabaseClient;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
