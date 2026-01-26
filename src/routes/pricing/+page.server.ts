import type { PageServerLoad } from './$types';
import { getPricingPlans, isStripeConfigured, getUserCurrentPlan, getAllPlans, getFreePlan } from '$lib/server/billing';

export const load: PageServerLoad = async ({ locals }) => {
	const seo = {
		title: 'Pricing',
		description: 'Choose the right plan for your AI text rewriting needs. Free tier with 500 words/month or upgrade for higher limits.',
		canonical: 'https://humanwriteup.com/pricing'
	};

	// Fetch dynamic pricing from Stripe (with fallback to hardcoded)
	const stripePlans = await getPricingPlans();
	
	// Fetch the free plan from DB to include in pricing
	const freePlan = await getFreePlan();
	
	// Build complete plans list with Free plan first
	const plans = [];
	
	// Add Free plan from DB
	if (freePlan) {
		plans.push({
			id: 'free',
			name: freePlan.name,
			description: 'For casual users',
			price: 'Free',
			priceNote: 'forever',
			wordLimit: freePlan.monthlyWordLimit,
			limitPeriod: 'month',
			features: [
				`${freePlan.monthlyWordLimit.toLocaleString()} words per month`,
				'AI text rewriting',
				'AI content detection',
				'Basic support'
			],
			limitations: [
				'No priority processing'
			],
			cta: 'Get Started',
			ctaLink: '/auth/register',
			highlighted: false,
			stripePriceId: undefined,
			yearlyStripePriceId: undefined
		});
	}
	
	// Add Stripe-fetched paid plans
	plans.push(...stripePlans);
	
	// If only one paid plan, highlight it
	if (plans.length === 2) {
		plans[1].highlighted = true;
	}
	
	// Check if Stripe is configured for checkout
	const stripeEnabled = isStripeConfigured();
	
	// Get user's current plan (if logged in)
	let currentPlanId: string | null = null;
	let currentPlanStripePriceId: string | null = null;
	if (locals.user) {
		const userPlan = await getUserCurrentPlan(locals.user.id);
		if (userPlan) {
			currentPlanId = userPlan.id;
			currentPlanStripePriceId = userPlan.stripePriceId;
		}
	}

	return { 
		seo, 
		plans, 
		stripeEnabled,
		isLoggedIn: !!locals.user,
		currentPlanId,
		currentPlanStripePriceId
	};
};
