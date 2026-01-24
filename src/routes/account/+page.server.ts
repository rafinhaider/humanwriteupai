/**
 * Account Page - Protected Route
 * 
 * Access Control (OPTION A):
 * - Not logged in → redirect to /auth/login
 * - Logged in but NOT verified → redirect to /check-email
 * - Verified users → allowed
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for account access.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getSubscription } from '$lib/server/billing';
import { getUsageStats } from '$lib/server/usage';
import { prisma } from '$lib/db/prisma';

export const load: PageServerLoad = async ({ locals, url }) => {
	// Require authentication for account page
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname);
		throw redirect(302, `/auth/login?redirect=${redirectTo}`);
	}

	// Require email verification (OPTION A)
	if (!locals.user.isEmailVerified) {
		throw redirect(302, '/check-email');
	}

	// Fetch subscription and usage data in parallel
	const [subscription, usageStats, userWithPlan] = await Promise.all([
		getSubscription(locals.user.id),
		getUsageStats({ userId: locals.user.id }),
		prisma.user.findUnique({
			where: { id: locals.user.id },
			select: {
				stripeCustomerId: true,
				createdAt: true,
				plan: {
					select: {
						name: true,
						monthlyWordLimit: true,
						price: true
					}
				}
			}
		})
	]);

	// Determine plan name for display
	let planName = 'Free';
	if (subscription?.plan === 'pro') {
		planName = 'Pro';
	} else if (userWithPlan?.plan?.name) {
		planName = userWithPlan.plan.name;
	}

	// Format subscription status for display
	let subscriptionStatus: string | null = null;
	let periodEndDate: string | null = null;
	let cancelAtPeriodEnd = false;

	if (subscription) {
		subscriptionStatus = subscription.status.toLowerCase();
		periodEndDate = subscription.periodEnd.toISOString();
		cancelAtPeriodEnd = subscription.cancelAtPeriodEnd;
	}

	return {
		user: {
			id: locals.user.id,
			email: locals.user.email,
			isEmailVerified: locals.user.isEmailVerified
		},
		billing: {
			planName,
			subscriptionStatus,
			periodEndDate,
			cancelAtPeriodEnd,
			hasStripeCustomer: Boolean(userWithPlan?.stripeCustomerId)
		},
		usage: {
			wordsUsed: usageStats.wordsUsed,
			wordLimit: usageStats.wordLimit,
			period: usageStats.period,
			remaining: usageStats.remaining,
			userType: usageStats.userType
		},
		createdAt: userWithPlan?.createdAt?.toISOString() || new Date().toISOString()
	};
};
