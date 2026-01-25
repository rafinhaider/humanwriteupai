// Billing service - server-side only
// Handles Stripe subscriptions and customer portal

import Stripe from 'stripe';
import { prisma } from '$lib/db/prisma';
import { SubscriptionStatus } from '@prisma/client';
import { STRIPE_SECRET_KEY, STRIPE_PRICE_PRO_MONTHLY, STRIPE_PRICE_PRO_YEARLY } from '$env/static/private';
import { PUBLIC_SITE_URL } from '$env/static/public';

// ============================================================================
// Configuration
// ============================================================================

const siteUrl = PUBLIC_SITE_URL || 'http://localhost:5173';

if (!STRIPE_SECRET_KEY) {
	console.error('[Billing] STRIPE_SECRET_KEY is not configured');
}

const stripe = new Stripe(STRIPE_SECRET_KEY || '', {
	apiVersion: '2025-01-27.acacia'
});

// ============================================================================
// Types
// ============================================================================

export interface SubscriptionInfo {
	id: string;
	userId: string;
	status: SubscriptionStatus;
	plan: 'free' | 'pro';
	priceId: string | null;
	periodStart: Date;
	periodEnd: Date;
	cancelAtPeriodEnd: boolean;
	stripeSubscriptionId: string | null;
}

export interface CheckoutResult {
	success: boolean;
	url?: string;
	error?: string;
}

export interface PortalResult {
	success: boolean;
	url?: string;
	error?: string;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get or create a Stripe customer for a user
 */
async function getOrCreateStripeCustomer(userId: string): Promise<string | null> {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: { id: true, email: true, stripeCustomerId: true }
	});

	if (!user) {
		return null;
	}

	// Return existing customer ID if present
	if (user.stripeCustomerId) {
		return user.stripeCustomerId;
	}

	// Create new Stripe customer
	try {
		const customer = await stripe.customers.create({
			email: user.email,
			metadata: {
				userId: user.id
			}
		});

		// Save customer ID to user
		await prisma.user.update({
			where: { id: userId },
			data: { stripeCustomerId: customer.id }
		});

		return customer.id;
	} catch (error) {
		console.error('[Billing] Failed to create Stripe customer');
		return null;
	}
}

/**
 * Find existing Stripe customer by email and link to user
 * Used when user has no stripeCustomerId but may have subscribed before
 * Returns: { found: true, customerId } | { found: false, reason }
 */
export async function findAndLinkStripeCustomer(
	userId: string
): Promise<{ found: true; customerId: string } | { found: false; reason: string }> {
	if (!STRIPE_SECRET_KEY) {
		return { found: false, reason: 'Stripe is not configured' };
	}

	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: { id: true, email: true, stripeCustomerId: true }
	});

	if (!user) {
		return { found: false, reason: 'User not found' };
	}

	// Already has a customer ID
	if (user.stripeCustomerId) {
		return { found: true, customerId: user.stripeCustomerId };
	}

	try {
		// Search for existing Stripe customer by email
		const customers = await stripe.customers.list({
			email: user.email,
			limit: 1
		});

		if (customers.data.length > 0) {
			const customerId = customers.data[0].id;

			// Link customer to user in DB
			await prisma.user.update({
				where: { id: userId },
				data: { stripeCustomerId: customerId }
			});

			return { found: true, customerId };
		}

		return { found: false, reason: 'No billing account found. Please start a subscription first.' };
	} catch (error) {
		console.error('[Billing] Failed to search for Stripe customer');
		return { found: false, reason: 'Unable to retrieve billing information. Please try again.' };
	}
}

/**
 * Map price ID to plan name
 */
function getPlanFromPriceId(priceId: string | null): 'free' | 'pro' {
	if (!priceId) return 'free';
	
	if (priceId === STRIPE_PRICE_PRO_MONTHLY || priceId === STRIPE_PRICE_PRO_YEARLY) {
		return 'pro';
	}
	
	// If no specific price IDs configured, assume any price is pro
	if (!STRIPE_PRICE_PRO_MONTHLY && !STRIPE_PRICE_PRO_YEARLY) {
		return 'pro';
	}
	
	return 'free';
}

// ============================================================================
// Main Functions
// ============================================================================

/**
 * Create a Stripe Checkout session for subscription
 */
export async function createCheckoutSession(
	userId: string,
	priceId: string,
	successUrl?: string,
	cancelUrl?: string
): Promise<CheckoutResult> {
	if (!STRIPE_SECRET_KEY) {
		return { success: false, error: 'Stripe is not configured' };
	}

	// Get or create Stripe customer
	const customerId = await getOrCreateStripeCustomer(userId);
	if (!customerId) {
		return { success: false, error: 'Failed to create customer' };
	}

	// Check if user already has an active subscription
	const existingSubscription = await prisma.subscription.findUnique({
		where: { userId },
		select: { status: true, stripeSubscriptionId: true }
	});

	if (existingSubscription?.status === SubscriptionStatus.ACTIVE) {
		return { success: false, error: 'You already have an active subscription. Please manage it from your billing page.' };
	}

	try {
		const session = await stripe.checkout.sessions.create({
			customer: customerId,
			mode: 'subscription',
			payment_method_types: ['card'],
			line_items: [
				{
					price: priceId,
					quantity: 1
				}
			],
			success_url: successUrl || `${siteUrl}/billing?success=true`,
			cancel_url: cancelUrl || `${siteUrl}/pricing?canceled=true`,
			subscription_data: {
				metadata: {
					// Include both userId and priceId for auditing/debugging
					userId,
					stripePriceId: priceId
				}
			},
			metadata: {
				// Session metadata - available in checkout.session.completed webhook
				userId,
				stripePriceId: priceId
			},
			// Allow promotion codes
			allow_promotion_codes: true,
			// Collect billing address for tax purposes
			billing_address_collection: 'auto',
			// Automatic tax calculation (if enabled in Stripe)
			// automatic_tax: { enabled: true },
		});

		console.log(`[Billing] Created checkout session for user ${userId}, priceId: ${priceId}`);
		return { success: true, url: session.url || undefined };
	} catch (error) {
		console.error('[Billing] Failed to create checkout session:', error);
		return { success: false, error: 'Failed to create checkout session' };
	}
}

/**
 * Create a Stripe Customer Portal session
 */
export async function createCustomerPortalSession(
	userId: string,
	returnUrl?: string
): Promise<PortalResult> {
	if (!STRIPE_SECRET_KEY) {
		return { success: false, error: 'Stripe is not configured' };
	}

	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: { stripeCustomerId: true }
	});

	if (!user?.stripeCustomerId) {
		return { success: false, error: 'No billing account found. Please subscribe first.' };
	}

	try {
		const session = await stripe.billingPortal.sessions.create({
			customer: user.stripeCustomerId,
			return_url: returnUrl || `${siteUrl}/billing`
		});

		return { success: true, url: session.url };
	} catch (error) {
		console.error('[Billing] Failed to create portal session');
		return { success: false, error: 'Failed to open billing portal' };
	}
}

/**
 * Get subscription info for a user
 */
export async function getSubscription(userId: string): Promise<SubscriptionInfo | null> {
	const subscription = await prisma.subscription.findUnique({
		where: { userId },
		select: {
			id: true,
			userId: true,
			status: true,
			priceId: true,
			periodStart: true,
			periodEnd: true,
			cancelAtPeriodEnd: true,
			stripeSubscriptionId: true
		}
	});

	if (!subscription) {
		return null;
	}

	return {
		id: subscription.id,
		userId: subscription.userId,
		status: subscription.status,
		plan: getPlanFromPriceId(subscription.priceId),
		priceId: subscription.priceId,
		periodStart: subscription.periodStart,
		periodEnd: subscription.periodEnd,
		cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
		stripeSubscriptionId: subscription.stripeSubscriptionId
	};
}

/**
 * Cancel a subscription (sets cancel_at_period_end)
 */
export async function cancelSubscription(userId: string): Promise<{ success: boolean; error?: string }> {
	if (!STRIPE_SECRET_KEY) {
		return { success: false, error: 'Stripe is not configured' };
	}

	const subscription = await prisma.subscription.findUnique({
		where: { userId },
		select: { stripeSubscriptionId: true }
	});

	if (!subscription?.stripeSubscriptionId) {
		return { success: false, error: 'No active subscription found' };
	}

	try {
		// Cancel at period end (user keeps access until period ends)
		await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
			cancel_at_period_end: true
		});

		// Update local record
		await prisma.subscription.update({
			where: { userId },
			data: { cancelAtPeriodEnd: true }
		});

		return { success: true };
	} catch (error) {
		console.error('[Billing] Failed to cancel subscription');
		return { success: false, error: 'Failed to cancel subscription' };
	}
}

/**
 * Reactivate a subscription that was set to cancel
 */
export async function reactivateSubscription(userId: string): Promise<{ success: boolean; error?: string }> {
	if (!STRIPE_SECRET_KEY) {
		return { success: false, error: 'Stripe is not configured' };
	}

	const subscription = await prisma.subscription.findUnique({
		where: { userId },
		select: { stripeSubscriptionId: true, cancelAtPeriodEnd: true }
	});

	if (!subscription?.stripeSubscriptionId) {
		return { success: false, error: 'No subscription found' };
	}

	if (!subscription.cancelAtPeriodEnd) {
		return { success: false, error: 'Subscription is not set to cancel' };
	}

	try {
		await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
			cancel_at_period_end: false
		});

		await prisma.subscription.update({
			where: { userId },
			data: { cancelAtPeriodEnd: false }
		});

		return { success: true };
	} catch (error) {
		console.error('[Billing] Failed to reactivate subscription');
		return { success: false, error: 'Failed to reactivate subscription' };
	}
}

/**
 * Get available price IDs for the frontend
 */
export function getAvailablePrices(): { monthly?: string; yearly?: string } {
	return {
		monthly: STRIPE_PRICE_PRO_MONTHLY || undefined,
		yearly: STRIPE_PRICE_PRO_YEARLY || undefined
	};
}

/**
 * Check if a user has an active paid subscription
 */
export async function hasActiveSubscription(userId: string): Promise<boolean> {
	const subscription = await prisma.subscription.findUnique({
		where: { userId },
		select: { status: true }
	});

	return subscription?.status === SubscriptionStatus.ACTIVE || 
	       subscription?.status === SubscriptionStatus.TRIALING;
}

// ============================================================================
// Dynamic Pricing - Fetch from Stripe
// ============================================================================

export interface StripePriceInfo {
	id: string;
	productId: string;
	productName: string;
	productDescription: string | null;
	unitAmount: number; // in cents
	currency: string;
	interval: 'month' | 'year' | 'week' | 'day';
	intervalCount: number;
	metadata: Record<string, string>;
}

export interface PricingPlan {
	id: string;
	name: string;
	description: string;
	price: string;
	priceNote: string;
	wordLimit: number;
	limitPeriod: string;
	features: string[];
	limitations: string[];
	cta: string;
	ctaLink: string;
	highlighted: boolean;
	stripePriceId?: string;
	interval?: 'monthly' | 'yearly';
	// Yearly pricing option (if available)
	yearlyPrice?: string;
	yearlyPriceNote?: string;
	yearlyStripePriceId?: string;
}

// Cache for Stripe prices (5 minute TTL)
let priceCache: { prices: StripePriceInfo[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch active prices from Stripe
 */
async function fetchStripePrices(): Promise<StripePriceInfo[]> {
	if (!STRIPE_SECRET_KEY) {
		return [];
	}

	// Check cache
	if (priceCache && Date.now() - priceCache.timestamp < CACHE_TTL_MS) {
		return priceCache.prices;
	}

	try {
		// Fetch all active prices with their products
		const prices = await stripe.prices.list({
			active: true,
			expand: ['data.product'],
			limit: 100
		});

		const priceInfos: StripePriceInfo[] = prices.data
			.filter(price => {
				// Only include recurring prices with active products
				if (price.type !== 'recurring') return false;
				const product = price.product as Stripe.Product;
				return product && product.active;
			})
			.map(price => {
				const product = price.product as Stripe.Product;
				return {
					id: price.id,
					productId: product.id,
					productName: product.name,
					productDescription: product.description,
					unitAmount: price.unit_amount || 0,
					currency: price.currency,
					interval: price.recurring?.interval || 'month',
					intervalCount: price.recurring?.interval_count || 1,
					metadata: { ...product.metadata, ...price.metadata }
				};
			});

		// Update cache
		priceCache = { prices: priceInfos, timestamp: Date.now() };

		return priceInfos;
	} catch (error) {
		console.error('[Billing] Failed to fetch Stripe prices:', error);
		return priceCache?.prices || [];
	}
}

/**
 * Format price for display
 */
function formatPrice(amountCents: number, currency: string): string {
	const amount = amountCents / 100;
	
	if (currency.toLowerCase() === 'usd') {
		return `$${amount.toLocaleString('en-US', { minimumFractionDigits: amount % 1 === 0 ? 0 : 2 })}`;
	}
	
	return new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: currency.toUpperCase()
	}).format(amount);
}

/**
 * Get word limit from metadata or default
 */
function getWordLimit(metadata: Record<string, string>): number {
	const limit = metadata.word_limit || metadata.wordLimit || metadata.words;
	return limit ? parseInt(limit, 10) : 50000;
}

/**
 * Get features from metadata or default
 */
function getFeatures(metadata: Record<string, string>, wordLimit: number, interval: string): string[] {
	// Check for custom features in metadata
	const customFeatures = metadata.features;
	if (customFeatures) {
		try {
			return JSON.parse(customFeatures);
		} catch {
			// Fall through to defaults
		}
	}

	// Default features based on plan type
	return [
		`${wordLimit.toLocaleString()} words per ${interval}`,
		'AI text rewriting',
		'AI content detection',
		'Server-side processing',
		'Full history access',
		'Priority support',
		'API access (coming soon)'
	];
}

/**
 * Get pricing plans - fetches from Stripe, groups by product with monthly/yearly options
 */
export async function getPricingPlans(): Promise<PricingPlan[]> {
	// Fetch Stripe prices
	const stripePrices = await fetchStripePrices();

	if (stripePrices.length === 0) {
		// Fallback: return hardcoded Pro plan only
		return [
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
				highlighted: true
			}
		];
	}

	// Group prices by product ID
	const productPrices = new Map<string, { 
		product: { id: string; name: string; description: string | null; metadata: Record<string, string> };
		monthly?: StripePriceInfo;
		yearly?: StripePriceInfo;
	}>();

	for (const price of stripePrices) {
		const existing = productPrices.get(price.productId);
		
		if (!existing) {
			productPrices.set(price.productId, {
				product: {
					id: price.productId,
					name: price.productName,
					description: price.productDescription,
					metadata: price.metadata
				},
				monthly: price.interval === 'month' ? price : undefined,
				yearly: price.interval === 'year' ? price : undefined
			});
		} else {
			if (price.interval === 'month' && !existing.monthly) {
				existing.monthly = price;
			} else if (price.interval === 'year' && !existing.yearly) {
				existing.yearly = price;
			}
		}
	}

	// Create plans from grouped products
	const plans: PricingPlan[] = [];

	for (const [productId, data] of productPrices) {
		// Prefer monthly price for display, fallback to yearly
		const primaryPrice = data.monthly || data.yearly;
		if (!primaryPrice) continue;

		const wordLimit = getWordLimit(data.product.metadata);
		const planName = data.product.metadata.plan_name || data.product.name;
		const isMonthlyPrimary = !!data.monthly;

		const plan: PricingPlan = {
			id: `stripe-${productId}`,
			name: planName,
			description: data.product.description || 'For professionals & teams',
			price: isMonthlyPrimary && data.monthly 
				? formatPrice(data.monthly.unitAmount, data.monthly.currency)
				: formatPrice((data.yearly?.unitAmount || 0) / 12, data.yearly?.currency || 'usd'),
			priceNote: 'per month',
			wordLimit,
			limitPeriod: 'month',
			features: getFeatures(data.product.metadata, wordLimit, 'month'),
			limitations: [],
			cta: `Upgrade to ${planName}`,
			ctaLink: '/billing',
			highlighted: false,
			stripePriceId: data.monthly?.id,
			interval: 'monthly'
		};

		// Add yearly pricing if available
		if (data.yearly) {
			plan.yearlyPrice = formatPrice(data.yearly.unitAmount, data.yearly.currency);
			plan.yearlyPriceNote = 'per year';
			plan.yearlyStripePriceId = data.yearly.id;
		}

		plans.push(plan);
	}

	// Sort by monthly price (cheapest first)
	plans.sort((a, b) => {
		const priceA = parseInt(a.price.replace(/[^0-9]/g, '')) || 0;
		const priceB = parseInt(b.price.replace(/[^0-9]/g, '')) || 0;
		return priceA - priceB;
	});

	// Highlight the middle plan (or first if only one)
	const highlightIndex = plans.length > 1 ? Math.floor(plans.length / 2) : 0;
	if (plans.length > 0) {
		plans[highlightIndex].highlighted = true;
	}

	return plans;
}

/**
 * Get a specific price by ID for checkout
 */
export async function getStripePrice(priceId: string): Promise<StripePriceInfo | null> {
	const prices = await fetchStripePrices();
	return prices.find(p => p.id === priceId) || null;
}

/**
 * Check if Stripe billing is configured
 */
export function isStripeConfigured(): boolean {
	return Boolean(STRIPE_SECRET_KEY);
}
