/**
 * GET /api/billing/status - Get current billing status
 * 
 * Protected Route - Requires:
 * - Authentication (logged in)
 * 
 * Returns normalized billing state for UI:
 * - Current plan (name, limits)
 * - Subscription status
 * - Period end date
 * - Whether portal is available
 */

import type { RequestHandler } from './$types';
import { getBillingStatus } from '$lib/server/billing';
import { json } from '@sveltejs/kit';
import { requireAuth } from '$lib/server/auth-guard';

export const GET: RequestHandler = async ({ locals }) => {
	// Require authentication
	const authError = requireAuth(locals);
	if (authError) {
		return authError;
	}

	try {
		const status = await getBillingStatus(locals.user!.id);
		return json(status);
	} catch (error) {
		console.error('[Billing Status] Failed to get billing status:', error);
		return json({ error: 'Failed to retrieve billing status' }, { status: 500 });
	}
};

// Force Node.js runtime for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
