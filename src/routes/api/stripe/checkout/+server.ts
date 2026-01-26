/**
 * POST /api/stripe/checkout - Create a Stripe Checkout session
 * 
 * Protected Route - Requires:
 * - Authentication (logged in)
 * - Email verification
 * 
 * IMPORTANT:
 * - priceId is validated against the Plan table before creating checkout
 * - NEVER trust client-provided priceId without validation
 * - Supabase Auth is the ONLY source of truth for authentication
 * - Email verification is mandatory for billing operations
 */

import type { RequestHandler } from './$types';
import { createCheckoutSession, getAvailablePrices, validatePriceId } from '$lib/server/billing';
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

	// Get price ID from request or use default from env
	let priceId = body.priceId;

	// If no explicit priceId, fall back to env-configured prices
	if (!priceId && body.interval) {
		const prices = getAvailablePrices();
		priceId = body.interval === 'yearly' ? prices.yearly : prices.monthly;
	}

	if (!priceId) {
		const prices = getAvailablePrices();
		priceId = prices.monthly; // Default to monthly
	}

	if (!priceId) {
		console.error('[Checkout] No price ID provided and no defaults configured');
		return json({ error: 'No price configured. Please contact support.' }, { status: 500 });
	}

	// CRITICAL: Validate priceId against our Plan table
	// This is a defense-in-depth check (also done in createCheckoutSession)
	const isValidPrice = await validatePriceId(priceId);
	if (!isValidPrice) {
		console.warn(`[Checkout] Rejected invalid priceId "${priceId}" for user ${locals.user!.id}`);
		return json({ error: 'Invalid price selected. Please refresh and try again.' }, { status: 400 });
	}

	const result = await createCheckoutSession(locals.user!.id, priceId);

	if (!result.success) {
		// Don't expose internal error details to client
		const isUserError = result.error?.includes('already have') || result.error?.includes('Invalid');
		return json(
			{ error: result.error }, 
			{ status: isUserError ? 400 : 500 }
		);
	}

	return json({ url: result.url });
};

// Force Node.js runtime for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
