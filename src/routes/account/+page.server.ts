/**
 * Account Page - Protected Route
 * 
 * Access Control:
 * - Not logged in → redirect to /auth/login
 * - Logged in but NOT verified → redirect to /check-email
 * - Verified users → allowed
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for account access.
 */

import type { PageServerLoad } from './$types';
import { requireVerifiedAuth } from '$lib/server/auth';
import { getBillingStatus } from '$lib/server/billing';
import { getUsageStats } from '$lib/server/usage';
import { prisma } from '$lib/db/prisma';

export const load: PageServerLoad = async (event) => {
	// Require authenticated AND verified user
	requireVerifiedAuth(event);

	const { locals } = event;

	// Fetch billing status, usage data, and user creation date in parallel
	const [billingStatus, usageStats, userCreatedAt] = await Promise.all([
		getBillingStatus(locals.user.id),
		getUsageStats({ userId: locals.user.id }),
		prisma.user.findUnique({
			where: { id: locals.user.id },
			select: { createdAt: true }
		})
	]);

	// Determine plan name for display (from User.planId -> Plan.name)
	const planName = billingStatus.currentPlan?.name || 'Free';

	// Format subscription status for display
	let subscriptionStatus: string | null = null;
	let periodEndDate: string | null = null;
	let cancelAtPeriodEnd = false;

	if (billingStatus.subscription) {
		// Convert enum to lowercase string for display
		subscriptionStatus = billingStatus.subscription.status.toLowerCase();
		periodEndDate = billingStatus.subscription.periodEnd;
		cancelAtPeriodEnd = billingStatus.subscription.cancelAtPeriodEnd;
	}

	return {
		user: {
			id: locals.user.id,
			email: locals.user.email,
			isEmailVerified: locals.user.isEmailVerified
		},
		billing: {
			planName,
			planLimits: billingStatus.currentPlan?.monthlyWordLimit || 500,
			subscriptionStatus,
			periodEndDate,
			cancelAtPeriodEnd,
			hasStripeCustomer: billingStatus.portalAvailable,
			isActive: billingStatus.isActive,
			isTrialing: billingStatus.isTrialing,
			isPastDue: billingStatus.isPastDue
		},
		usage: {
			wordsUsed: usageStats.wordsUsed,
			wordLimit: usageStats.wordLimit,
			period: usageStats.period,
			remaining: usageStats.remaining,
			userType: usageStats.userType
		},
		createdAt: userCreatedAt?.createdAt?.toISOString() || new Date().toISOString()
	};
};
