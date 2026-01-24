/**
 * Billing Page - Protected Route
 * 
 * Access Control:
 * - Not logged in → redirect to /auth/login
 * - Logged in but NOT verified → redirect to /check-email
 * - Verified users → allowed
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for billing access.
 */

import type { PageServerLoad } from './$types';
import { requireVerifiedAuth } from '$lib/server/auth';
import { getSubscription, getAvailablePrices } from '$lib/server/billing';
import { prisma } from '$lib/db/prisma';

export const load: PageServerLoad = async (event) => {
	// Require authenticated AND verified user
	requireVerifiedAuth(event);

	const { locals } = event;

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
