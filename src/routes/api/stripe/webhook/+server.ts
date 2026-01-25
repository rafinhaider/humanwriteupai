import type { RequestHandler } from './$types';
import Stripe from 'stripe';
import { prisma } from '$lib/db/prisma';
import { SubscriptionStatus, PaymentProvider } from '@prisma/client';
import { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } from '$env/static/private';

// ============================================================================
// Configuration
// ============================================================================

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
		case 'unpaid':
			return SubscriptionStatus.UNPAID;
		case 'canceled':
			return SubscriptionStatus.CANCELLED;
		case 'incomplete':
		case 'incomplete_expired':
			return SubscriptionStatus.INCOMPLETE;
		default:
			console.warn(`[Stripe Webhook] Unknown subscription status: ${stripeStatus}, defaulting to CANCELLED`);
			return SubscriptionStatus.CANCELLED;
	}
}

/**
 * CRITICAL: Deterministically find the Plan by Stripe Price ID
 * 
 * This is the ONLY correct way to map a Stripe subscription to a plan.
 * DO NOT use findFirst or any other method that picks "any" plan.
 * 
 * @param priceId - The Stripe Price ID from the subscription
 * @returns The Plan if found, null otherwise (with error logging)
 */
async function getPlanByStripePriceId(priceId: string | null): Promise<{ id: string; name: string } | null> {
	if (!priceId) {
		console.error('[Stripe Webhook] getPlanByStripePriceId called with null priceId');
		return null;
	}

	// Find the plan with this exact Stripe Price ID
	const plan = await prisma.plan.findUnique({
		where: { stripePriceId: priceId },
		select: { id: true, name: true }
	});

	if (!plan) {
		// CRITICAL: Do NOT fall back to findFirst or pick any plan!
		// Log the error so it can be investigated and fixed
		console.error(
			`[Stripe Webhook] PLAN_MAPPING_FAILED: No Plan found for Stripe Price ID "${priceId}". ` +
			`User will NOT be assigned a plan. ` +
			`Fix: Run "npm run db:seed" with the correct STRIPE_PRICE_* env vars, ` +
			`or manually insert a Plan row with stripePriceId="${priceId}".`
		);
		return null;
	}

	return plan;
}

/**
 * Get the free plan ID for downgrading users
 * Free plan is identified by having no stripePriceId and price = 0
 */
async function getFreePlanId(): Promise<string | null> {
	const freePlan = await prisma.plan.findFirst({
		where: {
			stripePriceId: null,
			price: 0
		},
		select: { id: true }
	});

	if (!freePlan) {
		console.warn('[Stripe Webhook] No free plan found in database. User will have planId=null on cancel.');
	}

	return freePlan?.id || null;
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
 * 
 * CRITICAL: Plan assignment is ONLY done if stripePriceId maps to an existing Plan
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
		console.error('[Stripe Webhook] checkout.session.completed: no user found for customer', customerId);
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

	// CRITICAL: Find the Plan by Stripe Price ID - DO NOT pick any random plan
	const plan = await getPlanByStripePriceId(priceId);
	
	// Determine subscription status - if plan mapping failed, mark as INCOMPLETE
	let subscriptionStatus = mapSubscriptionStatus(subscription.status);
	if (!plan && priceId) {
		// Plan mapping failed - subscription exists in Stripe but we can't map it
		// Mark as INCOMPLETE so it can be fixed later
		subscriptionStatus = SubscriptionStatus.INCOMPLETE;
		console.error(
			`[Stripe Webhook] checkout.session.completed: INCOMPLETE subscription for user ${user.id}. ` +
			`Price ID "${priceId}" has no matching Plan. User will NOT be upgraded.`
		);
	}

	// Upsert subscription record
	await prisma.subscription.upsert({
		where: { userId: user.id },
		update: {
			provider: PaymentProvider.STRIPE,
			status: subscriptionStatus,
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
			status: subscriptionStatus,
			stripeCustomerId: customerId,
			stripeSubscriptionId: subscriptionId,
			priceId,
			periodStart: new Date(subscription.current_period_start * 1000),
			periodEnd: new Date(subscription.current_period_end * 1000),
			cancelAtPeriodEnd: subscription.cancel_at_period_end
		}
	});

	// Update user's plan ONLY if we have a matching plan
	// DO NOT assign any plan if mapping failed!
	if (plan) {
		await prisma.user.update({
			where: { id: user.id },
			data: { planId: plan.id }
		});
		console.log(`[Stripe Webhook] User ${user.id} upgraded to plan "${plan.name}" (${plan.id})`);
	}
}

/**
 * Handle customer.subscription.created/updated/deleted events
 * Upsert Subscription row and set User.plan based on priceId
 * 
 * CRITICAL: Plan assignment is deterministic based on stripePriceId mapping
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
		console.error('[Stripe Webhook] subscription change: no user found for customer', customerId);
		return;
	}

	const priceId = subscription.items.data[0]?.price.id || null;
	
	// CRITICAL: Find Plan by Stripe Price ID - deterministic mapping
	const plan = await getPlanByStripePriceId(priceId);
	
	// Determine the subscription status
	let status = isDeleted ? SubscriptionStatus.CANCELLED : mapSubscriptionStatus(subscription.status);
	
	// If plan mapping failed on an active subscription, mark as INCOMPLETE
	if (!plan && priceId && (status === SubscriptionStatus.ACTIVE || status === SubscriptionStatus.TRIALING)) {
		status = SubscriptionStatus.INCOMPLETE;
		console.error(
			`[Stripe Webhook] subscription change: INCOMPLETE for user ${user.id}. ` +
			`Price ID "${priceId}" has no matching Plan.`
		);
	}

	// Upsert subscription record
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
		// Only upgrade if we have a valid plan mapping
		if (plan) {
			await prisma.user.update({
				where: { id: user.id },
				data: { planId: plan.id }
			});
			console.log(`[Stripe Webhook] User ${user.id} plan set to "${plan.name}" (${plan.id})`);
		}
		// If plan is null, DO NOT assign any plan - leave user on their current plan
	} else if (isDeleted || status === SubscriptionStatus.CANCELLED || status === SubscriptionStatus.UNPAID) {
		// Downgrade to free plan (or null if no free plan exists)
		const freePlanId = await getFreePlanId();
		await prisma.user.update({
			where: { id: user.id },
			data: { planId: freePlanId }
		});
		console.log(`[Stripe Webhook] User ${user.id} downgraded to free plan (status: ${status})`);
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
 * Set user/subscription to past_due/unpaid and potentially downgrade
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
		console.warn(`[Stripe Webhook] invoice.payment_failed: no subscription found for ${subscriptionId}`);
		return;
	}

	// Fetch the latest subscription status from Stripe
	const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);
	const status = mapSubscriptionStatus(stripeSubscription.status);

	// Update subscription status
	await prisma.subscription.update({
		where: { id: subscription.id },
		data: {
			status,
			cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end
		}
	});

	console.log(`[Stripe Webhook] invoice.payment_failed: subscription ${subscriptionId} status is now ${status}`);

	// Handle plan access based on status
	if (status === SubscriptionStatus.PAST_DUE) {
		// Keep the plan but mark as past_due - user still has limited access
		// The application logic should check subscription status for grace period
		console.log(`[Stripe Webhook] User ${subscription.userId} is PAST_DUE - plan access maintained during grace period`);
	} else if (status === SubscriptionStatus.CANCELLED || status === SubscriptionStatus.UNPAID) {
		// Remove plan access - downgrade to free
		const freePlanId = await getFreePlanId();
		await prisma.user.update({
			where: { id: subscription.userId },
			data: { planId: freePlanId }
		});
		console.log(`[Stripe Webhook] User ${subscription.userId} downgraded to free plan due to ${status}`);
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
