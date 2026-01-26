/**
 * POST /api/stripe/portal - Create a Stripe Customer Portal session
 * 
 * Protected Route - Requires:
 * - Authentication (logged in)
 * - Email verification
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for billing operations.
 */

import type { RequestHandler } from './$types';
import { findAndLinkStripeCustomer } from '$lib/server/billing';
import { json } from '@sveltejs/kit';
import { prisma } from '$lib/db/prisma';
import Stripe from 'stripe';
import { requireEmailVerified } from '$lib/server/auth-guard';
import { STRIPE_SECRET_KEY } from '$env/static/private';
import { PUBLIC_SITE_URL } from '$env/static/public';

const siteUrl = PUBLIC_SITE_URL || 'http://localhost:5173';

// Lazy-init Stripe to avoid issues if key not present
let stripe: Stripe | null = null;
function getStripe(): Stripe | null {
	if (!STRIPE_SECRET_KEY) return null;
	if (!stripe) {
		stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2025-12-15.clover' });
	}
	return stripe;
}

export const POST: RequestHandler = async ({ locals }) => {
	// Require authentication AND email verification
	const authError = requireEmailVerified(locals);
	if (authError) {
		return authError;
	}

	const stripeClient = getStripe();
	if (!stripeClient) {
		return json({ error: true, message: 'Billing is not configured' }, { status: 500 });
	}

	// Fetch user's stripeCustomerId from DB
	const user = await prisma.user.findUnique({
		where: { id: locals.user!.id },
		select: { stripeCustomerId: true, email: true }
	});

	if (!user) {
		return json({ error: true, message: 'User not found' }, { status: 404 });
	}

	let stripeCustomerId = user.stripeCustomerId;

	// If no stripeCustomerId, try to find existing customer by email
	if (!stripeCustomerId) {
		const linkResult = await findAndLinkStripeCustomer(locals.user!.id);

		if (!linkResult.found) {
			return json(
				{
					error: true,
					message: linkResult.reason
				},
				{ status: 400 }
			);
		}

		stripeCustomerId = linkResult.customerId;
	}

	// Create portal session
	try {
		const session = await stripeClient.billingPortal.sessions.create({
			customer: stripeCustomerId,
			return_url: `${siteUrl}/account`
		});

		return json({ url: session.url });
	} catch (error) {
		console.error('[Portal] Failed to create portal session');
		return json(
			{
				error: true,
				message: 'Unable to open billing portal. Please try again.'
			},
			{ status: 500 }
		);
	}
};

// Force Node.js runtime for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
