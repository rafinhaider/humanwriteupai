// Billing service - server-side only
// Handles Stripe and PayPal subscriptions

export interface Subscription {
	id: string;
	userId: string;
	provider: 'stripe' | 'paypal';
	status: 'active' | 'cancelled' | 'past_due';
	periodEnd: Date;
}

// Billing functions will be implemented here
// - createCheckoutSession(userId, planId)
// - handleStripeWebhook(event)
// - handlePayPalWebhook(event)
// - getSubscription(userId)
// - cancelSubscription(subscriptionId)
// - updatePlan(userId, newPlanId)
