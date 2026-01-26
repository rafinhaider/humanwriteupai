import type { PageServerLoad } from './$types';
import { getBillingStatus } from '$lib/server/billing';

export const load: PageServerLoad = async ({ locals }) => {
	const billingStatus = await getBillingStatus(locals.user!.id);
	
	return {
		billing: billingStatus
	};
};
