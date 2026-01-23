import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { logout } from '$lib/server/auth';

// Handle GET request - redirect to home with logout action
export const load: PageServerLoad = async ({ cookies }) => {
	await logout(cookies);
	throw redirect(302, '/');
};

// Handle POST request for form-based logout
export const actions: Actions = {
	default: async ({ cookies }) => {
		await logout(cookies);
		throw redirect(302, '/');
	}
};
