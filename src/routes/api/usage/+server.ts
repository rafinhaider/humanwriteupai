import type { RequestHandler } from './$types';

// GET /api/usage - Get current usage stats
export const GET: RequestHandler = async ({ locals }) => {
	// Implementation will return:
	// - Current usage (words used)
	// - Limit (based on plan)
	// - Period (daily or monthly)
	return new Response(JSON.stringify({ message: 'Not implemented' }), {
		status: 501,
		headers: { 'Content-Type': 'application/json' }
	});
};
