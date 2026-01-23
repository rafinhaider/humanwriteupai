import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getSubscription, type SubscriptionInfo } from '$lib/server/billing';
import { getUsageStats, type UsageStats } from '$lib/server/usage';
import { prisma } from '$lib/db/prisma';

export const load: PageServerLoad = async ({ locals, url }) => {
	// Require authentication for account page
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname);
		throw redirect(302, `/login?redirect=${redirectTo}`);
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
		user: locals.user,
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
