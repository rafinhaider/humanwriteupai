/**
 * AI Detector Page - Server Load
 * 
 * This page is publicly accessible for SEO purposes.
 * However, the AI tool requires authentication and email verification.
 * 
 * Access states:
 * - Not logged in: Show login prompt
 * - Logged in, NOT verified: Show verification prompt
 * - Logged in, verified: Full access to tool
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Determine access state
	const isLoggedIn = locals.user !== null;
	const isVerified = locals.user?.isEmailVerified ?? false;
	const canUseTool = isLoggedIn && isVerified;

	return {
		seo: {
			title: 'AI Content Detector - Check for AI-Generated Text',
			description: 'Analyze text to get an informational AI detection score. Results are experimental estimates only.',
			canonical: 'https://humanwriteup.com/ai-detector'
		},
		// Access state for UI
		isLoggedIn,
		isVerified,
		canUseTool,
		// User info for display
		user: locals.user ? {
			email: locals.user.email,
			isEmailVerified: locals.user.isEmailVerified
		} : null
	};
};
