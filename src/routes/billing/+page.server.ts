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
import { getBillingStatus, getAvailablePrices, getAllPlans } from '$lib/server/billing';

export const load: PageServerLoad = async (event) => {
	// Require authenticated AND verified user
	requireVerifiedAuth(event);

	const { locals, url } = event;

	// Get comprehensive billing status
	const billingStatus = await getBillingStatus(locals.user.id);
	
	// Get all plans for the plan selector
	const allPlans = await getAllPlans();

	// Get available prices for upgrade
	const prices = getAvailablePrices();
	
	// Check if this is a return from checkout
	const isCheckoutSuccess = url.searchParams.get('success') === '1';
	const isCheckoutCanceled = url.searchParams.get('canceled') === '1';

	return {
		// Current plan from User.planId
		currentPlan: billingStatus.currentPlan,
		// Subscription details
		subscription: billingStatus.subscription ? {
			status: billingStatus.subscription.status,
			periodEnd: billingStatus.subscription.periodEnd,
			cancelAtPeriodEnd: billingStatus.subscription.cancelAtPeriodEnd,
			hasStripeSubscription: billingStatus.subscription.hasStripeSubscription
		} : null,
		// Status flags
		isActive: billingStatus.isActive,
		isTrialing: billingStatus.isTrialing,
		isPastDue: billingStatus.isPastDue,
		isCanceled: billingStatus.isCanceled,
		portalAvailable: billingStatus.portalAvailable,
		// All available plans
		allPlans: allPlans.map(p => ({
			id: p.id,
			name: p.name,
			monthlyWordLimit: p.monthlyWordLimit,
			price: p.price,
			isPaid: !!p.stripePriceId,
			stripePriceId: p.stripePriceId
		})),
		// Price availability
		prices: {
			hasMonthly: !!prices.monthly,
			hasYearly: !!prices.yearly
		},
		// Checkout flow state
		isCheckoutSuccess,
		isCheckoutCanceled
	};
};
