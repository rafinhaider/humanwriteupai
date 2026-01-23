import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { register, login, isGoogleOAuthConfigured } from '$lib/server/auth';

export const load: PageServerLoad = async ({ locals, url }) => {
	// If user is already logged in, redirect to dashboard
	if (locals.user) {
		const redirectTo = url.searchParams.get('redirect') || '/dashboard';
		throw redirect(302, redirectTo);
	}

	// Get error from URL (e.g., from OAuth callback)
	const error = url.searchParams.get('error');

	return {
		redirect: url.searchParams.get('redirect') || '/dashboard',
		googleEnabled: isGoogleOAuthConfigured(),
		oauthError: error
	};
};

export const actions: Actions = {
	login: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const email = formData.get('email') as string;
		const password = formData.get('password') as string;

		const result = await login(email, password, cookies);

		if (!result.success) {
			return {
				success: false,
				error: result.error,
				email
			};
		}

		// Redirect to the requested page or dashboard
		const redirectTo = url.searchParams.get('redirect') || '/dashboard';
		throw redirect(302, redirectTo);
	},

	register: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const email = formData.get('email') as string;
		const password = formData.get('password') as string;
		const confirmPassword = formData.get('confirmPassword') as string;

		// Validate passwords match
		if (password !== confirmPassword) {
			return {
				success: false,
				error: 'Passwords do not match',
				email,
				isRegister: true
			};
		}

		const result = await register(email, password, cookies);

		if (!result.success) {
			return {
				success: false,
				error: result.error,
				email,
				isRegister: true
			};
		}

		// Redirect to the requested page or dashboard
		const redirectTo = url.searchParams.get('redirect') || '/dashboard';
		throw redirect(302, redirectTo);
	}
};
