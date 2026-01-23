import type { RequestHandler } from './$types';
import Stripe from 'stripe';
import { prisma } from '$lib/db/prisma';
import { SubscriptionStatus, PaymentProvider } from '@prisma/client';

// ============================================================================
// Configuration
// ============================================================================

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

// Price ID to plan mapping - add your price IDs here
// TODO: Move these to env vars (STRIPE_PRICE_PRO_MONTHLY, STRIPE_PRICE_PRO_YEARLY) if not already set
const PAID_PRICE_IDS = new Set([
	process.env.STRIPE_PRICE_PRO_MONTHLY,
	process.env.STRIPE_PRICE_PRO_YEARLY
].filter(Boolean));

// Fallback: treat any price ID as "pro" if no specific IDs are configured
const hasPriceConfig = PAID_PRICE_IDS.size > 0;

if (!STRIPE_SECRET_KEY) {
	console.error('[Stripe Webhook] STRIPE_SECRET_KEY is not configured');
}
if (!STRIPE_WEBHOOK_SECRET) {
	console.error('[Stripe Webhook] STRIPE_WEBHOOK_SECRET is not configured');
}

const stripe = new Stripe(STRIPE_SECRET_KEY || '', {
	apiVersion: '2025-01-27.acacia'
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if an event has already been processed (idempotency)
 */
async function isEventProcessed(eventId: string): Promise<boolean> {
	const existing = await prisma.stripeEvent.findUnique({
		where: { id: eventId }
	});
	return !!existing;
}

/**
 * Mark an event as processed
 */
async function markEventProcessed(eventId: string, eventType: string): Promise<void> {
	await prisma.stripeEvent.upsert({
		where: { id: eventId },
		update: {},
		create: {
			id: eventId,
			type: eventType
		}
	});
}

/**
 * Map Stripe subscription status to our SubscriptionStatus enum
 */
function mapSubscriptionStatus(stripeStatus: string): SubscriptionStatus {
	switch (stripeStatus) {
		case 'active':
			return SubscriptionStatus.ACTIVE;
		case 'trialing':
			return SubscriptionStatus.TRIALING;
		case 'past_due':
			return SubscriptionStatus.PAST_DUE;
		case 'canceled':
		case 'unpaid':
		case 'incomplete':
		case 'incomplete_expired':
			return SubscriptionStatus.CANCELLED;
		default:
			return SubscriptionStatus.CANCELLED;
	}
}

/**
 * Determine plan ID based on price ID
 * Returns the plan ID for "pro" tier if it's a paid price, null otherwise
 */
async function getPlanIdFromPriceId(priceId: string | null): Promise<string | null> {
	if (!priceId) return null;

	// Check if this is a recognized paid price
	const isPaidPrice = hasPriceConfig ? PAID_PRICE_IDS.has(priceId) : true;

	if (!isPaidPrice) return null;

	// Find the pro plan (or create logic to match specific plans)
	// For now, find any plan that is not free (price > 0)
	const proPlan = await prisma.plan.findFirst({
		where: {
			price: { gt: 0 }
		},
		orderBy: {
			price: 'asc'
		}
	});

	return proPlan?.id || null;
}

/**
 * Find user by Stripe customer ID
 */
async function findUserByStripeCustomerId(stripeCustomerId: string) {
	return prisma.user.findFirst({
		where: { stripeCustomerId }
	});
}

/**
 * Find user by email from Stripe customer
 */
async function findUserByStripeCustomer(customerId: string) {
	try {
		const customer = await stripe.customers.retrieve(customerId);
		if (customer.deleted) return null;

		const email = (customer as Stripe.Customer).email;
		if (!email) return null;

		return prisma.user.findUnique({
			where: { email }
		});
	} catch {
		return null;
	}
}

// ============================================================================
// Event Handlers
// ============================================================================

/**
 * Handle checkout.session.completed event
 * Attach stripeCustomerId to user and set up subscription
 */
async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session): Promise<void> {
	if (session.mode !== 'subscription') {
		// Only handle subscription checkouts
		return;
	}

	const customerId = session.customer as string;
	const subscriptionId = session.subscription as string;

	if (!customerId || !subscriptionId) {
		console.error('[Stripe Webhook] checkout.session.completed missing customer or subscription');
		return;
	}

	// Find user - first by stripeCustomerId, then by email
	let user = await findUserByStripeCustomerId(customerId);

	if (!user) {
		user = await findUserByStripeCustomer(customerId);
	}

	if (!user) {
		console.error('[Stripe Webhook] checkout.session.completed: no user found for customer');
		return;
	}

	// Attach stripeCustomerId to user if not present
	if (!user.stripeCustomerId) {
		await prisma.user.update({
			where: { id: user.id },
			data: { stripeCustomerId: customerId }
		});
	}

	// Fetch full subscription details from Stripe
	const subscription = await stripe.subscriptions.retrieve(subscriptionId);
	const priceId = subscription.items.data[0]?.price.id || null;

	// Get plan ID based on price
	const planId = await getPlanIdFromPriceId(priceId);

	// Upsert subscription record
	await prisma.subscription.upsert({
		where: { userId: user.id },
		update: {
			provider: PaymentProvider.STRIPE,
			status: mapSubscriptionStatus(subscription.status),
			stripeCustomerId: customerId,
			stripeSubscriptionId: subscriptionId,
			priceId,
			periodStart: new Date(subscription.current_period_start * 1000),
			periodEnd: new Date(subscription.current_period_end * 1000),
			cancelAtPeriodEnd: subscription.cancel_at_period_end
		},
		create: {
			userId: user.id,
			provider: PaymentProvider.STRIPE,
			status: mapSubscriptionStatus(subscription.status),
			stripeCustomerId: customerId,
			stripeSubscriptionId: subscriptionId,
			priceId,
			periodStart: new Date(subscription.current_period_start * 1000),
			periodEnd: new Date(subscription.current_period_end * 1000),
			cancelAtPeriodEnd: subscription.cancel_at_period_end
		}
	});

	// Update user's plan if we have a matching plan
	if (planId) {
		await prisma.user.update({
			where: { id: user.id },
			data: { planId }
		});
	}
}

/**
 * Handle customer.subscription.created/updated/deleted events
 * Upsert Subscription row and set User.plan based on priceId
 */
async function handleSubscriptionChange(
	subscription: Stripe.Subscription,
	isDeleted: boolean = false
): Promise<void> {
	const customerId = subscription.customer as string;
	const subscriptionId = subscription.id;

	// Find user by stripeCustomerId
	let user = await findUserByStripeCustomerId(customerId);

	if (!user) {
		// Try to find by email
		user = await findUserByStripeCustomer(customerId);

		// If found, attach the stripeCustomerId
		if (user && !user.stripeCustomerId) {
			await prisma.user.update({
				where: { id: user.id },
				data: { stripeCustomerId: customerId }
			});
		}
	}

	if (!user) {
		console.error('[Stripe Webhook] subscription change: no user found for customer');
		return;
	}

	const priceId = subscription.items.data[0]?.price.id || null;
	const status = isDeleted ? SubscriptionStatus.CANCELLED : mapSubscriptionStatus(subscription.status);

	// Upsert subscription
	await prisma.subscription.upsert({
		where: { userId: user.id },
		update: {
			provider: PaymentProvider.STRIPE,
			status,
			stripeCustomerId: customerId,
			stripeSubscriptionId: subscriptionId,
			priceId,
			periodStart: new Date(subscription.current_period_start * 1000),
			periodEnd: new Date(subscription.current_period_end * 1000),
			cancelAtPeriodEnd: subscription.cancel_at_period_end
		},
		create: {
			userId: user.id,
			provider: PaymentProvider.STRIPE,
			status,
			stripeCustomerId: customerId,
			stripeSubscriptionId: subscriptionId,
			priceId,
			periodStart: new Date(subscription.current_period_start * 1000),
			periodEnd: new Date(subscription.current_period_end * 1000),
			cancelAtPeriodEnd: subscription.cancel_at_period_end
		}
	});

	// Update user's plan based on subscription status
	if (status === SubscriptionStatus.ACTIVE || status === SubscriptionStatus.TRIALING) {
		const planId = await getPlanIdFromPriceId(priceId);
		if (planId) {
			await prisma.user.update({
				where: { id: user.id },
				data: { planId }
			});
		}
	} else if (isDeleted || status === SubscriptionStatus.CANCELLED) {
		// Remove plan (set to free)
		await prisma.user.update({
			where: { id: user.id },
			data: { planId: null }
		});
	}
}

/**
 * Handle invoice.payment_succeeded event
 * Update currentPeriodEnd and trigger usage reset on renewal
 */
async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
	// Only process subscription invoices
	if (!invoice.subscription) {
		return;
	}

	const subscriptionId = invoice.subscription as string;
	const customerId = invoice.customer as string;

	// Find the subscription in our database
	const subscription = await prisma.subscription.findUnique({
		where: { stripeSubscriptionId: subscriptionId },
		include: { user: true }
	});

	if (!subscription) {
		// Subscription might not exist yet if this is the first invoice
		// The checkout.session.completed or subscription.created event will handle it
		return;
	}

	// Fetch the latest subscription details from Stripe
	const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);

	// Update subscription period
	await prisma.subscription.update({
		where: { id: subscription.id },
		data: {
			status: mapSubscriptionStatus(stripeSubscription.status),
			periodStart: new Date(stripeSubscription.current_period_start * 1000),
			periodEnd: new Date(stripeSubscription.current_period_end * 1000),
			cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end
		}
	});

	// Check if this is a renewal (not the first invoice)
	// billing_reason: 'subscription_cycle' indicates a renewal
	if (invoice.billing_reason === 'subscription_cycle') {
		// TODO: Reset monthly usage if a resetMonthlyUsage function exists
		// The current usage system is date-based and aggregates within the billing period,
		// so usage automatically "resets" when the new period starts.
		// If explicit reset is needed in the future, call:
		// await resetMonthlyUsage(subscription.userId);
		//
		// For now, the period update above is sufficient since getCurrentUsage()
		// in usage.ts aggregates usage between periodStart and periodEnd.
	}
}

/**
 * Handle invoice.payment_failed event
 * Set user/subscription to past_due/unpaid
 */
async function handleInvoicePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
	// Only process subscription invoices
	if (!invoice.subscription) {
		return;
	}

	const subscriptionId = invoice.subscription as string;

	// Find the subscription
	const subscription = await prisma.subscription.findUnique({
		where: { stripeSubscriptionId: subscriptionId }
	});

	if (!subscription) {
		return;
	}

	// Fetch the latest subscription status from Stripe
	const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);
	const status = mapSubscriptionStatus(stripeSubscription.status);

	// Update subscription status
	await prisma.subscription.update({
		where: { id: subscription.id },
		data: {
			status
		}
	});

	// If subscription is past_due or cancelled, potentially remove plan access
	if (status === SubscriptionStatus.PAST_DUE) {
		// Keep the plan but mark as past_due - user still has limited access
		// The application logic should check subscription status
	} else if (status === SubscriptionStatus.CANCELLED) {
		// Remove plan access
		await prisma.user.update({
			where: { id: subscription.userId },
			data: { planId: null }
		});
	}
}

// ============================================================================
// Main Webhook Handler
// ============================================================================

export const POST: RequestHandler = async ({ request }) => {
	// Verify required environment variables
	if (!STRIPE_SECRET_KEY || !STRIPE_WEBHOOK_SECRET) {
		console.error('[Stripe Webhook] Missing required environment variables');
		return new Response(JSON.stringify({ error: 'Server configuration error' }), {
			status: 500,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	// Get raw body for signature verification
	const rawBody = await request.text();
	const signature = request.headers.get('stripe-signature');

	if (!signature) {
		return new Response(JSON.stringify({ error: 'Missing stripe-signature header' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	// Verify webhook signature
	let event: Stripe.Event;
	try {
		event = stripe.webhooks.constructEvent(rawBody, signature, STRIPE_WEBHOOK_SECRET);
	} catch (err) {
		console.error('[Stripe Webhook] Signature verification failed');
		return new Response(JSON.stringify({ error: 'Invalid signature' }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	// Idempotency check - skip if already processed
	const alreadyProcessed = await isEventProcessed(event.id);
	if (alreadyProcessed) {
		// Return 200 to acknowledge - event was already handled
		return new Response(JSON.stringify({ received: true, status: 'already_processed' }), {
			status: 200,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	// Process the event
	try {
		switch (event.type) {
			case 'checkout.session.completed': {
				const session = event.data.object as Stripe.Checkout.Session;
				await handleCheckoutSessionCompleted(session);
				break;
			}

			case 'customer.subscription.created':
			case 'customer.subscription.updated': {
				const subscription = event.data.object as Stripe.Subscription;
				await handleSubscriptionChange(subscription, false);
				break;
			}

			case 'customer.subscription.deleted': {
				const subscription = event.data.object as Stripe.Subscription;
				await handleSubscriptionChange(subscription, true);
				break;
			}

			case 'invoice.payment_succeeded': {
				const invoice = event.data.object as Stripe.Invoice;
				await handleInvoicePaymentSucceeded(invoice);
				break;
			}

			case 'invoice.payment_failed': {
				const invoice = event.data.object as Stripe.Invoice;
				await handleInvoicePaymentFailed(invoice);
				break;
			}

			default:
				// Unhandled event type - still mark as processed to prevent retries
				break;
		}

		// Mark event as processed after successful handling
		await markEventProcessed(event.id, event.type);

	} catch (err) {
		// Log error but don't expose details
		console.error('[Stripe Webhook] Error processing event:', event.type);
		// Still return 200 to prevent Stripe from retrying indefinitely
		// The event will not be marked as processed, so manual intervention may be needed
		return new Response(JSON.stringify({ received: true, status: 'error' }), {
			status: 200,
			headers: { 'Content-Type': 'application/json' }
		});
	}

	return new Response(JSON.stringify({ received: true }), {
		status: 200,
		headers: { 'Content-Type': 'application/json' }
	});
};

// Force Node.js runtime (not Edge) for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
