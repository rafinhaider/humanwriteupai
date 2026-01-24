/**
 * AI Rewriter Page - Server Load
 * 
 * This page is publicly accessible (SEO page).
 * Unverified users can use the tool with guest limits (OPTION A).
 * A verification banner is shown to logged-in unverified users.
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Determine if we should show the verification banner
	// Show banner if: logged in but NOT verified
	const showVerificationBanner = locals.user !== null && !locals.user.isEmailVerified;

	return {
		seo: {
			title: 'AI Text Rewriter - Transform AI Text to Human',
			description: 'Transform AI-generated content into natural, human-like text. Our secure AI text rewriter preserves your meaning while making text sound authentic.',
			canonical: 'https://humanwriteup.com/ai-rewriter'
		},
		// User info for UI (banner display)
		user: locals.user ? {
			email: locals.user.email,
			isEmailVerified: locals.user.isEmailVerified
		} : null,
		showVerificationBanner
	};
};
