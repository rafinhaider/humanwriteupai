/**
 * Server Hooks - Runs on every request
 * 
 * Handles:
 * - Supabase session validation (Supabase Auth is the ONLY source of truth)
 * - Email verification status check
 * - Fingerprinting for guest tracking
 * - IP extraction for rate limiting
 * 
 * IMPORTANT:
 * - Email verification is mandatory for full access
 * - Google OAuth users are treated as verified by default
 * - Unverified users operate in Guest mode for AI tools
 */

import type { Handle } from '@sveltejs/kit';
import { createHash } from 'node:crypto';
import { createServerSupabaseClient, isEmailVerified } from '$lib/supabase/server';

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
	event.locals.supabase = createServerSupabaseClient(event.cookies);

	// 1. Extract client IP (x-forwarded-for first, then getClientAddress())
	const ip = getClientIP(event);
	event.locals.ip = ip;

	// 2. Generate fingerprint for all requests (guest tracking)
	const userAgent = event.request.headers.get('user-agent') || 'unknown';
	event.locals.fingerprint = generateFingerprint(ip, userAgent);

	// 3. Supabase Authentication - validate session and populate user
	// Supabase Auth is the ONLY source of truth for authentication
	const {
		data: { session }
	} = await event.locals.supabase.auth.getSession();

	if (session?.user) {
		const supabaseUser = session.user;
		
		// Determine if email is verified
		// Google OAuth users are always considered verified
		const emailVerified = isEmailVerified(supabaseUser);

		event.locals.user = {
			id: supabaseUser.id,
			email: supabaseUser.email || '',
			isEmailVerified: emailVerified
		};
	}

	const response = await resolve(event);

	return response;
};
