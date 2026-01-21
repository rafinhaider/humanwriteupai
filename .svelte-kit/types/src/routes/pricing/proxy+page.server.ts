// @ts-nocheck
import type { PageServerLoad } from './$types';

export const load = async () => {
	const seo = {
		title: 'Pricing',
		description: 'Choose the right plan for your AI text rewriting needs. Free tier with 500 words/day or upgrade for unlimited access.',
		canonical: 'https://humanwriteup.com/pricing'
	};

	const plans = [
		{
			id: 'guest',
			name: 'Guest',
			description: 'Try without signing up',
			price: 'Free',
			priceNote: 'No account needed',
			wordLimit: 300,
			limitPeriod: 'day',
			features: [
				'300 words per day',
				'AI text rewriting',
				'AI content detection',
				'Server-side processing',
				'No data stored'
			],
			limitations: [
				'No history saved',
				'Basic support'
			],
			cta: 'Try Now',
			ctaLink: '/ai-rewriter',
			highlighted: false
		},
		{
			id: 'free',
			name: 'Free',
			description: 'For individual creators',
			price: 'Free',
			priceNote: 'With account',
			wordLimit: 500,
			limitPeriod: 'day',
			features: [
				'500 words per day',
				'AI text rewriting',
				'AI content detection',
				'Server-side processing',
				'Rewrite history',
				'Usage dashboard'
			],
			limitations: [
				'Email support'
			],
			cta: 'Create Account',
			ctaLink: '/dashboard',
			highlighted: true
		},
		{
			id: 'pro',
			name: 'Pro',
			description: 'For professionals & teams',
			price: '$19',
			priceNote: 'per month',
			wordLimit: 50000,
			limitPeriod: 'month',
			features: [
				'50,000 words per month',
				'AI text rewriting',
				'AI content detection',
				'Server-side processing',
				'Full history access',
				'Priority support',
				'API access (coming soon)'
			],
			limitations: [],
			cta: 'Upgrade to Pro',
			ctaLink: '/billing',
			highlighted: false
		}
	];

	return { seo, plans };
};
;null as any as PageServerLoad;