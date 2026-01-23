// Billing service - server-side only
// Handles Stripe subscriptions and customer portal

import Stripe from 'stripe';
import { prisma } from '$lib/db/prisma';
import { SubscriptionStatus } from '@prisma/client';

// ============================================================================
// Configuration
// ============================================================================

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || 'http://localhost:5173';

if (!STRIPE_SECRET_KEY) {
	console.error('[Billing] STRIPE_SECRET_KEY is not configured');
}

const stripe = new Stripe(STRIPE_SECRET_KEY || '', {
	apiVersion: '2025-01-27.acacia'
});

// Price IDs - configure these in your environment
const STRIPE_PRICE_PRO_MONTHLY = process.env.STRIPE_PRICE_PRO_MONTHLY;
const STRIPE_PRICE_PRO_YEARLY = process.env.STRIPE_PRICE_PRO_YEARLY;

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
			success_url: successUrl || `${PUBLIC_SITE_URL}/billing?success=true`,
			cancel_url: cancelUrl || `${PUBLIC_SITE_URL}/pricing?canceled=true`,
			subscription_data: {
				metadata: {
					userId
				}
			},
			metadata: {
				userId
			},
			// Allow promotion codes
			allow_promotion_codes: true,
			// Collect billing address for tax purposes
			billing_address_collection: 'auto',
			// Automatic tax calculation (if enabled in Stripe)
			// automatic_tax: { enabled: true },
		});

		return { success: true, url: session.url || undefined };
	} catch (error) {
		console.error('[Billing] Failed to create checkout session');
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
			return_url: returnUrl || `${PUBLIC_SITE_URL}/billing`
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
