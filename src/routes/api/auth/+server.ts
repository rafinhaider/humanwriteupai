import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { register, login, logout } from '$lib/server/auth';

// POST /api/auth - Handle login, register, and logout
export const POST: RequestHandler = async ({ request, cookies }) => {
	let body: { action?: string; email?: string; password?: string };
	
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const { action, email, password } = body;

	// Handle different auth actions
	switch (action) {
		case 'register': {
			if (!email || !password) {
				return json({ error: 'Email and password are required' }, { status: 400 });
			}

			const result = await register(email, password, cookies);

			if (!result.success) {
				return json({ error: result.error }, { status: 400 });
			}

			return json({
				success: true,
				user: {
					id: result.user!.id,
					email: result.user!.email
				}
			});
		}

		case 'login': {
			if (!email || !password) {
				return json({ error: 'Email and password are required' }, { status: 400 });
			}

			const result = await login(email, password, cookies);

			if (!result.success) {
				return json({ error: result.error }, { status: 400 });
			}

			return json({
				success: true,
				user: {
					id: result.user!.id,
					email: result.user!.email
				}
			});
		}

		case 'logout': {
			await logout(cookies);
			return json({ success: true });
		}

		default:
			return json({ error: 'Invalid action. Use: register, login, or logout' }, { status: 400 });
	}
};

// DELETE /api/auth - Logout (alternative endpoint)
export const DELETE: RequestHandler = async ({ cookies }) => {
	await logout(cookies);
	return json({ success: true });
};

// Force Node.js runtime for Prisma compatibility
export const config = {
	runtime: 'nodejs20.x'
};
