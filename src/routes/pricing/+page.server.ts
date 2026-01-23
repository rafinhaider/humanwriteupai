import type { PageServerLoad } from './$types';
import { getPricingPlans, isStripeConfigured } from '$lib/server/billing';

export const load: PageServerLoad = async () => {
	const seo = {
		title: 'Pricing',
		description: 'Choose the right plan for your AI text rewriting needs. Free tier with 500 words/day or upgrade for unlimited access.',
		canonical: 'https://humanwriteup.com/pricing'
	};

	// Fetch dynamic pricing from Stripe (with fallback to hardcoded)
	const plans = await getPricingPlans();
	
	// Check if Stripe is configured for checkout
	const stripeEnabled = isStripeConfigured();

	return { seo, plans, stripeEnabled };
};
