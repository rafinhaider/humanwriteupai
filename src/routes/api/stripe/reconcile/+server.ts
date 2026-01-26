/**
 * POST /api/stripe/reconcile - Reconcile subscription state with Stripe
 * 
 * Protected Route - Requires:
 * - Authentication (logged in)
 * - Email verification
 * 
 * Use this:
 * - After returning from checkout (success url) to ensure DB is synced
 * - When billing page detects potential stale status
 * - For manual sync triggered by user
 * 
 * This fetches the latest subscription data from Stripe and updates:
 * - Subscription table (status, period dates, cancel flag)
 * - User.planId (based on subscription status and price mapping)
 */

import type { RequestHandler } from './$types';
import { reconcileSubscription } from '$lib/server/billing';
import { json } from '@sveltejs/kit';
import { requireEmailVerified } from '$lib/server/auth-guard';

export const POST: RequestHandler = async ({ locals }) => {
	// Require authentication AND email verification
	const authError = requireEmailVerified(locals);
	if (authError) {
		return authError;
	}

	try {
		const result = await reconcileSubscription(locals.user!.id);

		if (!result.success) {
			return json({ 
				error: true, 
				message: result.error || 'Failed to sync subscription' 
			}, { status: 500 });
		}

		return json({
			success: true,
			updated: result.updated,
			planName: result.planName,
			subscriptionStatus: result.subscriptionStatus
		});
	} catch (error) {
		console.error('[Reconcile] Unexpected error:', error);
		return json({ 
			error: true, 
			message: 'An unexpected error occurred' 
		}, { status: 500 });
	}
};

// Force Node.js runtime for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
