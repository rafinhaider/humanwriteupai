/**
 * Billing Page - Protected Route
 * 
 * Access Control (OPTION A):
 * - Not logged in → redirect to /auth/login
 * - Logged in but NOT verified → redirect to /check-email
 * - Verified users → allowed
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for billing access.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getSubscription, getAvailablePrices } from '$lib/server/billing';
import { prisma } from '$lib/db/prisma';

export const load: PageServerLoad = async ({ locals, url }) => {
	// Require authentication for billing page
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname);
		throw redirect(302, `/auth/login?redirect=${redirectTo}`);
	}

	// Require email verification (OPTION A)
	if (!locals.user.isEmailVerified) {
		throw redirect(302, '/check-email');
	}

	// Get subscription info
	const subscription = await getSubscription(locals.user.id);

	// Get user's plan info
	const user = await prisma.user.findUnique({
		where: { id: locals.user.id },
		select: {
			plan: {
				select: {
					name: true,
					monthlyWordLimit: true,
					price: true
				}
			},
			stripeCustomerId: true
		}
	});

	// Get available prices for upgrade
	const prices = getAvailablePrices();

	return {
		subscription: subscription ? {
			status: subscription.status,
			plan: subscription.plan,
			periodStart: subscription.periodStart.toISOString(),
			periodEnd: subscription.periodEnd.toISOString(),
			cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
			hasStripeSubscription: !!subscription.stripeSubscriptionId
		} : null,
		userPlan: user?.plan ? {
			name: user.plan.name,
			monthlyWordLimit: user.plan.monthlyWordLimit,
			price: user.plan.price
		} : null,
		hasStripeCustomer: !!user?.stripeCustomerId,
		prices: {
			hasMonthly: !!prices.monthly,
			hasYearly: !!prices.yearly
		}
	};
};
