import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Determine access state
	const isLoggedIn = locals.user !== null;
	const isVerified = locals.user?.isEmailVerified ?? false;
	const canUseTool = isLoggedIn && isVerified;

	return {
		seo: {
			title: 'HumanWriteup - Make AI Text Sound Human',
			description: 'Transform AI-generated content into natural, human-like text. Our secure AI text rewriter and detector tools help you create authentic content with server-side processing.',
			canonical: 'https://humanwriteup.com/'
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
