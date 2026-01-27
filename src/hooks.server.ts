/**
 * Server Hooks - Runs on every request
 * 
 * Session Validation (Every Request):
 * - Server checks Supabase session from cookies
 * - If no session: locals.user = null
 * - If session exists: locals.user = { id, email, verified }
 * - Run DB sync (idempotent upsert) to ensure user exists in Prisma
 * 
 * IMPORTANT:
 * - Supabase Auth is the ONLY source of truth for authentication
 * - Email verification is mandatory for AI tools and full access
 * - Google OAuth users are treated as verified by default
 * 
 * SECURITY NOTE:
 * - We use getUser() instead of getSession() for user identity verification.
 * - getSession() only reads cookies locally and can be spoofed by clients.
 * - getUser() makes a server-side call to Supabase Auth to verify the JWT.
 * - This is required for production security per Supabase recommendations.
 */

import type { Handle } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { createServerSupabaseClient, isEmailVerified } from '$lib/supabase/server';
import { prisma } from '$lib/db';
import { dev } from '$app/environment';

/**
 * Get server-verified user from Supabase Auth.
 * 
 * IMPORTANT: This uses getUser() which verifies the JWT against Supabase Auth servers.
 * Never use getSession().user for authorization - it only reads from cookies and can be spoofed.
 * 
 * @param supabase - Server-side Supabase client
 * @returns Verified user object or null if not authenticated
 */
async function getVerifiedUser(supabase: SupabaseClient): Promise<{
	id: string;
	email: string;
	isEmailVerified: boolean;
} | null> {
	// getUser() sends a request to Supabase Auth server to validate the JWT
	// This is the ONLY secure way to verify user identity on the server
	const { data: { user }, error } = await supabase.auth.getUser();

	if (error || !user) {
		return null;
	}

	return {
		id: user.id,
		email: user.email || '',
		isEmailVerified: isEmailVerified(user)
	};
}

/**
 * Sync authenticated user to Prisma database.
 * Creates user if they don't exist, updates email if changed.
 * 
 * This runs on every request with a session (idempotent upsert).
 * Safe to run multiple times - ensures user record exists in database
 * for usage tracking, subscriptions, etc.
 * 
 * NOTE: This only creates/updates the User record.
 * Plans, usage, and subscriptions should NOT be updated without a verified session.
 * 
 * @param userId - Supabase Auth user ID
 * @param email - User's email address
 */
async function syncUserToDatabase(userId: string, email: string): Promise<void> {
	try {
		await prisma.user.upsert({
			where: { id: userId },
			update: { email: email.toLowerCase().trim() },
			create: {
				id: userId,
				email: email.toLowerCase().trim()
				// planId is optional, defaults to null (free tier)
				// role defaults to USER
			}
		});
	} catch (error) {
		// Log but don't crash the request - user sync is not critical for page rendering
		if (dev) {
			console.error('[Hooks] Failed to sync user to database:', error);
		}
	}
}

/**
 * Generate a stable fingerprint from IP + User-Agent
 * Does NOT store raw IP or UA - only the full SHA-256 hash
 */
function generateFingerprint(ip: string, userAgent: string): string {
	const data = `${ip}:${userAgent}`;
	return createHash('sha256').update(data).digest('hex');
}

/**
 * Extract client IP from request
 * Priority: x-forwarded-for > getClientAddress() > other headers > fallback
 */
function getClientIP(event: Parameters<Handle>[0]['event']): string {
	const request = event.request;

	// Priority 1: x-forwarded-for (common proxy/load balancer header)
	// Can contain multiple IPs, take the first (original client)
	const forwardedFor = request.headers.get('x-forwarded-for');
	if (forwardedFor) {
		return forwardedFor.split(',')[0].trim();
	}

	// Priority 2: SvelteKit's platform-provided client address
	try {
		const platformIP = event.getClientAddress();
		if (platformIP) {
			return platformIP;
		}
	} catch {
		// getClientAddress() may throw if not available in current adapter
	}

	// Priority 3: Other common proxy headers
	const realIP = request.headers.get('x-real-ip');
	if (realIP) {
		return realIP.trim();
	}

	// Cloudflare
	const cfConnectingIP = request.headers.get('cf-connecting-ip');
	if (cfConnectingIP) {
		return cfConnectingIP.trim();
	}

	// Last resort fallback
	return 'unknown-ip';
}

export const handle: Handle = async ({ event, resolve }) => {
	// Initialize locals with defaults
	event.locals.user = null;
	event.locals.fingerprint = null;
	event.locals.ip = 'unknown-ip';
	
	// Create Supabase client with full event for proper cookie handling
	// This is critical for exchangeCodeForSession() to set cookies correctly
	event.locals.supabase = createServerSupabaseClient(event);

	// 1. Extract client IP (x-forwarded-for first, then getClientAddress())
	const ip = getClientIP(event);
	event.locals.ip = ip;

	// 2. Generate fingerprint for rate limiting purposes
	const userAgent = event.request.headers.get('user-agent') || 'unknown';
	event.locals.fingerprint = generateFingerprint(ip, userAgent);

	// 3. Supabase Authentication - validate user identity
	// Uses getUser() which verifies the JWT against Supabase Auth servers
	// This is required for security - getSession() only reads cookies and can be spoofed
	const verifiedUser = await getVerifiedUser(event.locals.supabase);
	event.locals.user = verifiedUser;

	// 4. Sync authenticated user to Prisma database
	// This ensures the user exists in our database for usage tracking, etc.
	// This is idempotent and safe to run on every request
	// NOTE: Only syncs basic user info, not plans/usage (those require verification)
	if (verifiedUser && verifiedUser.email) {
		// Don't await - let it run in background to not block page rendering
		// The upsert is idempotent so it's safe even if it runs multiple times
		syncUserToDatabase(verifiedUser.id, verifiedUser.email);
	}

	const response = await resolve(event);

	return response;
};
