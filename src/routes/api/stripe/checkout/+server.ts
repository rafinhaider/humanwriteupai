/**
 * POST /api/stripe/checkout - Create a Stripe Checkout session
 * 
 * Protected Route - Requires:
 * - Authentication (logged in)
 * - Email verification
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for billing operations.
 */

import type { RequestHandler } from './$types';
import { createCheckoutSession, getAvailablePrices } from '$lib/server/billing';
import { json } from '@sveltejs/kit';
import { requireEmailVerified } from '$lib/server/auth-guard';

export const POST: RequestHandler = async ({ request, locals }) => {
	// Require authentication AND email verification
	const authError = requireEmailVerified(locals);
	if (authError) {
		return authError;
	}

	let body: { priceId?: string; interval?: 'monthly' | 'yearly' };
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	// Get price ID from request or use default
	let priceId = body.priceId;

	if (!priceId && body.interval) {
		const prices = getAvailablePrices();
		priceId = body.interval === 'yearly' ? prices.yearly : prices.monthly;
	}

	if (!priceId) {
		const prices = getAvailablePrices();
		priceId = prices.monthly; // Default to monthly
	}

	if (!priceId) {
		return json({ error: 'No price configured. Please contact support.' }, { status: 500 });
	}

	const result = await createCheckoutSession(locals.user!.id, priceId);

	if (!result.success) {
		return json({ error: result.error }, { status: 400 });
	}

	return json({ url: result.url });
};

// Force Node.js runtime for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
