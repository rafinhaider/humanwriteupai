// Billing service - server-side only
// Handles Stripe subscriptions and customer portal
//
// IMPORTANT: Stripe is the source of truth for payment state.
// Plan table is authoritative for app features.
// User.planId is ONLY updated via webhook events (never from client).

import Stripe from 'stripe';
import { prisma } from '$lib/db/prisma';
import { SubscriptionStatus, PaymentProvider } from '@prisma/client';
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
	apiVersion: '2025-12-15.clover'
});

// ============================================================================
// Types
// ============================================================================

export interface SubscriptionInfo {
	id: string;
	userId: string;
	status: SubscriptionStatus;
	priceId: string | null;
	periodStart: Date;
	periodEnd: Date;
	cancelAtPeriodEnd: boolean;
	stripeSubscriptionId: string | null;
	stripeCustomerId: string | null;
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
// Plan Lookup Helpers (Single Source of Truth)
// ============================================================================

/**
 * CRITICAL: Deterministically find a Plan by its Stripe Price ID
 * 
 * This is the ONLY correct way to map a Stripe subscription to a plan.
 * DO NOT use findFirst or any other method that picks "any" plan.
 * 
 * @param priceId - The Stripe Price ID from the subscription
 * @returns The Plan if found, null otherwise (with error logging)
 */
export async function getPlanByStripePriceId(priceId: string): Promise<{
	id: string;
	name: string;
	monthlyWordLimit: number;
	price: number;
} | null> {
	if (!priceId) {
		console.error('[Billing] getPlanByStripePriceId called with empty priceId');
		return null;
	}

	const plan = await prisma.plan.findUnique({
		where: { stripePriceId: priceId },
		select: { id: true, name: true, monthlyWordLimit: true, price: true }
	});

	if (!plan) {
		// CRITICAL: Do NOT fall back to findFirst or pick any plan!
		console.error(
			`[Billing] PLAN_MAPPING_FAILED: No Plan found for Stripe Price ID "${priceId}". ` +
			`Fix: Add a Plan row with stripePriceId="${priceId}" or check your Stripe Price configuration.`
		);
		return null;
	}

	return plan;
}

/**
 * Get the Free plan ID for downgrading users when subscription ends
 * Free plan is identified by having no stripePriceId and price = 0
 */
export async function getFreePlanId(): Promise<string | null> {
	const freePlan = await prisma.plan.findFirst({
		where: {
			stripePriceId: null,
			price: 0
		},
		select: { id: true }
	});

	if (!freePlan) {
		console.warn('[Billing] No free plan found in database. User will have planId=null on cancel.');
	}

	return freePlan?.id || null;
}

/**
 * Get the Free plan with full details
 */
export async function getFreePlan(): Promise<{
	id: string;
	name: string;
	monthlyWordLimit: number;
	price: number;
} | null> {
	const freePlan = await prisma.plan.findFirst({
		where: {
			stripePriceId: null,
			price: 0
		},
		select: { id: true, name: true, monthlyWordLimit: true, price: true }
	});

	return freePlan;
}

/**
 * Get all plans from the database
 * Returns both free and paid plans for the pricing page
 */
export async function getAllPlans(): Promise<Array<{
	id: string;
	name: string;
	monthlyWordLimit: number;
	price: number;
	stripePriceId: string | null;
	stripeProductId: string | null;
}>> {
	return prisma.plan.findMany({
		select: {
			id: true,
			name: true,
			monthlyWordLimit: true,
			price: true,
			stripePriceId: true,
			stripeProductId: true
		},
		orderBy: { price: 'asc' }
	});
}

/**
 * Validate that a priceId exists in our Plan table
 * Used before creating checkout sessions to prevent invalid subscriptions
 */
export async function validatePriceId(priceId: string): Promise<boolean> {
	const plan = await prisma.plan.findUnique({
		where: { stripePriceId: priceId },
		select: { id: true }
	});
	return !!plan;
}

// ============================================================================
// Customer Helper Functions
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
 * Get user's current plan from database
 * Returns the actual Plan data, not a hardcoded string
 */
export async function getUserCurrentPlan(userId: string): Promise<{
	id: string;
	name: string;
	monthlyWordLimit: number;
	price: number;
	stripePriceId: string | null;
} | null> {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: {
			plan: {
				select: {
					id: true,
					name: true,
					monthlyWordLimit: true,
					price: true,
					stripePriceId: true
				}
			}
		}
	});

	return user?.plan || null;
}

// ============================================================================
// Main Functions
// ============================================================================

/**
 * Create a Stripe Checkout session for subscription
 * 
 * IMPORTANT: priceId is validated against the Plan table before creating the session.
 * This prevents users from subscribing to arbitrary Stripe prices that aren't in our system.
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

	// CRITICAL: Validate priceId against our Plan table
	// This ensures we only allow subscriptions to prices we recognize
	const plan = await getPlanByStripePriceId(priceId);
	if (!plan) {
		console.error(`[Billing] Checkout rejected: Invalid priceId "${priceId}" - not found in Plan table`);
		return { success: false, error: 'Invalid price selected. Please refresh and try again.' };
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
			success_url: successUrl || `${siteUrl}/billing?success=1`,
			cancel_url: cancelUrl || `${siteUrl}/pricing?canceled=1`,
			client_reference_id: userId, // For webhook correlation
			subscription_data: {
				metadata: {
					// Include both userId and priceId for auditing/debugging
					userId,
					stripePriceId: priceId,
					planId: plan.id
				}
			},
			metadata: {
				// Session metadata - available in checkout.session.completed webhook
				userId,
				stripePriceId: priceId,
				planId: plan.id
			},
			// Allow promotion codes
			allow_promotion_codes: true,
			// Collect billing address for tax purposes
			billing_address_collection: 'auto',
		});

		console.log(`[Billing] Created checkout session for user ${userId}, plan "${plan.name}" (priceId: ${priceId})`);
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
			stripeSubscriptionId: true,
			stripeCustomerId: true
		}
	});

	if (!subscription) {
		return null;
	}

	return {
		id: subscription.id,
		userId: subscription.userId,
		status: subscription.status,
		priceId: subscription.priceId,
		periodStart: subscription.periodStart,
		periodEnd: subscription.periodEnd,
		cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
		stripeSubscriptionId: subscription.stripeSubscriptionId,
		stripeCustomerId: subscription.stripeCustomerId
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
// Billing Status (for UI)
// ============================================================================

export interface BillingStatus {
	// Current plan from User.planId
	currentPlan: {
		id: string;
		name: string;
		monthlyWordLimit: number;
		price: number;
		isPaid: boolean;
	} | null;
	// Subscription info (if any)
	subscription: {
		status: SubscriptionStatus;
		periodEnd: string;
		cancelAtPeriodEnd: boolean;
		hasStripeSubscription: boolean;
	} | null;
	// Whether user can access Stripe portal
	portalAvailable: boolean;
	// Status flags
	isActive: boolean;
	isTrialing: boolean;
	isPastDue: boolean;
	isCanceled: boolean;
}

/**
 * Get comprehensive billing status for a user
 * This is the recommended function for UI to call
 */
export async function getBillingStatus(userId: string): Promise<BillingStatus> {
	const [currentPlan, subscription, user] = await Promise.all([
		getUserCurrentPlan(userId),
		getSubscription(userId),
		prisma.user.findUnique({
			where: { id: userId },
			select: { stripeCustomerId: true }
		})
	]);

	const hasStripeCustomer = !!user?.stripeCustomerId;
	const status = subscription?.status;

	return {
		currentPlan: currentPlan ? {
			id: currentPlan.id,
			name: currentPlan.name,
			monthlyWordLimit: currentPlan.monthlyWordLimit,
			price: currentPlan.price,
			isPaid: !!currentPlan.stripePriceId
		} : null,
		subscription: subscription ? {
			status: subscription.status,
			periodEnd: subscription.periodEnd.toISOString(),
			cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
			hasStripeSubscription: !!subscription.stripeSubscriptionId
		} : null,
		portalAvailable: hasStripeCustomer,
		isActive: status === SubscriptionStatus.ACTIVE,
		isTrialing: status === SubscriptionStatus.TRIALING,
		isPastDue: status === SubscriptionStatus.PAST_DUE,
		isCanceled: subscription?.cancelAtPeriodEnd || status === SubscriptionStatus.CANCELLED
	};
}

// ============================================================================
// Reconciliation (Sync DB with Stripe)
// ============================================================================

/**
 * Map Stripe subscription status to our SubscriptionStatus enum
 */
function mapStripeStatus(stripeStatus: string): SubscriptionStatus {
	switch (stripeStatus) {
		case 'active':
			return SubscriptionStatus.ACTIVE;
		case 'trialing':
			return SubscriptionStatus.TRIALING;
		case 'past_due':
			return SubscriptionStatus.PAST_DUE;
		case 'unpaid':
			return SubscriptionStatus.UNPAID;
		case 'canceled':
			return SubscriptionStatus.CANCELLED;
		case 'incomplete':
		case 'incomplete_expired':
			return SubscriptionStatus.INCOMPLETE;
		default:
			console.warn(`[Billing] Unknown Stripe status: ${stripeStatus}, defaulting to CANCELLED`);
			return SubscriptionStatus.CANCELLED;
	}
}

export interface ReconcileResult {
	success: boolean;
	error?: string;
	updated?: boolean;
	planId?: string | null;
	planName?: string | null;
	subscriptionStatus?: SubscriptionStatus;
}

/**
 * Reconcile a user's subscription state with Stripe
 * Fetches the latest subscription from Stripe and updates the DB accordingly
 * 
 * Use this:
 * - After returning from checkout (success url)
 * - When billing page loads and detects potential stale status
 * - Manually via admin action
 */
export async function reconcileSubscription(userId: string): Promise<ReconcileResult> {
	if (!STRIPE_SECRET_KEY) {
		return { success: false, error: 'Stripe is not configured' };
	}

	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: { stripeCustomerId: true, planId: true }
	});

	if (!user?.stripeCustomerId) {
		// No Stripe customer = nothing to reconcile
		return { success: true, updated: false };
	}

	try {
		// Fetch all subscriptions for this customer from Stripe
		const subscriptions = await stripe.subscriptions.list({
			customer: user.stripeCustomerId,
			status: 'all',
			limit: 10,
			expand: ['data.items.data.price']
		});

		// Find the "current" subscription (active or trialing takes priority)
		const activeStatuses = ['active', 'trialing', 'past_due'];
		let currentSub = subscriptions.data.find(s => activeStatuses.includes(s.status));
		
		// If no active subscription, take the most recent one
		if (!currentSub && subscriptions.data.length > 0) {
			currentSub = subscriptions.data[0];
		}

		if (!currentSub) {
			// No subscription in Stripe - ensure user is on free plan
			const freePlanId = await getFreePlanId();
			
			// Delete any stale subscription record
			await prisma.subscription.deleteMany({ where: { userId } });
			
			// Set user to free plan if they have a paid plan
			if (user.planId && user.planId !== freePlanId) {
				await prisma.user.update({
					where: { id: userId },
					data: { planId: freePlanId }
				});
			}

			return { 
				success: true, 
				updated: true, 
				planId: freePlanId,
				planName: 'Free'
			};
		}

		// Get the price ID from the subscription
		const priceId = currentSub.items.data[0]?.price.id || null;
		const status = mapStripeStatus(currentSub.status);

		// Find the matching plan
		const plan = priceId ? await getPlanByStripePriceId(priceId) : null;

		// Determine what plan the user should be on
		let targetPlanId: string | null = null;
		let targetPlanName: string | null = null;

		if (status === SubscriptionStatus.ACTIVE || 
			status === SubscriptionStatus.TRIALING ||
			status === SubscriptionStatus.PAST_DUE) {
			// Active subscription - use the mapped plan (or keep current if mapping failed)
			if (plan) {
				targetPlanId = plan.id;
				targetPlanName = plan.name;
			} else {
				// Plan mapping failed - don't change the user's current plan
				targetPlanId = user.planId;
			}
		} else {
			// Canceled/expired - downgrade to free
			const freePlanId = await getFreePlanId();
			targetPlanId = freePlanId;
			targetPlanName = 'Free';
		}

		// Extract period dates safely (newer Stripe SDK types may be stricter)
		const periodStartTimestamp = (currentSub as unknown as { current_period_start: number }).current_period_start;
		const periodEndTimestamp = (currentSub as unknown as { current_period_end: number }).current_period_end;
		const cancelAtEnd = (currentSub as unknown as { cancel_at_period_end: boolean }).cancel_at_period_end;

		// Upsert the subscription record
		await prisma.subscription.upsert({
			where: { userId },
			update: {
				provider: PaymentProvider.STRIPE,
				status,
				stripeCustomerId: user.stripeCustomerId,
				stripeSubscriptionId: currentSub.id,
				priceId,
				periodStart: new Date(periodStartTimestamp * 1000),
				periodEnd: new Date(periodEndTimestamp * 1000),
				cancelAtPeriodEnd: cancelAtEnd
			},
			create: {
				userId,
				provider: PaymentProvider.STRIPE,
				status,
				stripeCustomerId: user.stripeCustomerId,
				stripeSubscriptionId: currentSub.id,
				priceId,
				periodStart: new Date(periodStartTimestamp * 1000),
				periodEnd: new Date(periodEndTimestamp * 1000),
				cancelAtPeriodEnd: cancelAtEnd
			}
		});

		// Update user's plan if changed
		if (targetPlanId !== user.planId) {
			await prisma.user.update({
				where: { id: userId },
				data: { planId: targetPlanId }
			});
			console.log(`[Billing] Reconciled user ${userId} to plan "${targetPlanName}" (${targetPlanId})`);
		}

		return {
			success: true,
			updated: true,
			planId: targetPlanId,
			planName: targetPlanName,
			subscriptionStatus: status
		};

	} catch (error) {
		console.error('[Billing] Failed to reconcile subscription:', error);
		return { success: false, error: 'Failed to sync with Stripe' };
	}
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
