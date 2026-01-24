/**
 * GET /api/usage - Get current usage stats
 * 
 * Returns usage stats for the current user or guest.
 * Unverified users are treated as guests (OPTION A behavior).
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import type { RequestHandler } from './$types';
import { getUsageStats } from '$lib/server/usage';
import { getEffectiveIdentifier } from '$lib/server/auth-guard';
import { json } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ locals }) => {
	// Get effective identifier (handles guest fallback for unverified users)
	const identifier = getEffectiveIdentifier(locals);
	
	// Get usage stats
	const stats = await getUsageStats({
		userId: identifier.userId,
		fingerprint: identifier.fingerprint
	});

	return json({
		used: stats.wordsUsed,
		limit: stats.wordLimit,
		period: stats.period,
		remaining: stats.remaining,
		userType: identifier.isGuest ? 'guest' : stats.userType
	});
};
