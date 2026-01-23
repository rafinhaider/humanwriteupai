import type { RequestHandler } from './$types';
import { createCustomerPortalSession } from '$lib/server/billing';
import { json } from '@sveltejs/kit';

// POST /api/stripe/portal - Create a Stripe Customer Portal session
export const POST: RequestHandler = async ({ locals }) => {
	// Require authentication
	if (!locals.user) {
		return json({ error: 'Please sign in to manage your subscription' }, { status: 401 });
	}

	const result = await createCustomerPortalSession(locals.user.id);

	if (!result.success) {
		return json({ error: result.error }, { status: 400 });
	}

	return json({ url: result.url });
};

// Force Node.js runtime for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
