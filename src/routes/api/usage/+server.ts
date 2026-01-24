/**
 * GET /api/usage - Get current usage stats
 * 
 * Returns usage stats for the authenticated and verified user.
 * Returns 401 if not authenticated, 403 if not verified.
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import type { RequestHandler } from './$types';
import { getUsageStats } from '$lib/server/usage';
import { requireVerifiedUser } from '$lib/server/auth-guard';
import { json } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ locals }) => {
	// Require authentication and email verification
	const authError = requireVerifiedUser(locals);
	if (authError) {
		return authError;
	}
	
	// Get usage stats for the verified user
	const stats = await getUsageStats({
		userId: locals.user!.id
	});

	return json({
		used: stats.wordsUsed,
		limit: stats.wordLimit,
		period: stats.period,
		remaining: stats.remaining,
		userType: stats.userType
	});
};
