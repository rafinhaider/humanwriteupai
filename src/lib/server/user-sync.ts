/**
 * User Sync - Ensures Supabase Auth users exist in the database
 * 
 * DB Sync Rules:
 * - Only run DB sync AFTER a session exists
 * - On first sync: create Prisma User with default role (USER) and no plan (free tier)
 * - This is idempotent - safe to call multiple times
 * 
 * Supabase Auth creates users in auth.users, but our application
 * needs users in the public.User table for:
 * - Usage tracking
 * - Subscription management
 * - Detection history
 * 
 * Called from:
 * - /auth/callback (after session is established)
 * - hooks.server.ts (safety net on every request with session)
 * 
 * NOTE: Plans, usage, and subscriptions should NOT be updated
 * without a verified session - that enforcement happens elsewhere.
 */

import { prisma } from '$lib/db';
import { dev } from '$app/environment';

/** Log only in development mode */
function devLog(...args: unknown[]) {
	if (dev) {
		console.log(...args);
	}
}

/**
 * Ensure a user exists in the database.
 * Creates the user if they don't exist, returns existing user otherwise.
 * 
 * This should ONLY be called after a session exists.
 * 
 * @param userId - Supabase Auth user ID (UUID)
 * @param email - User's email address
 * @returns The user record from the database
 */
export async function ensureUserInDatabase(userId: string, email: string) {
	try {
		// Try to find existing user first
		let user = await prisma.user.findUnique({
			where: { id: userId }
		});

		if (!user) {
			// User doesn't exist, create them with defaults
			// - role: defaults to USER (from Prisma schema)
			// - planId: null (free tier)
			user = await prisma.user.create({
				data: {
					id: userId,
					email: email.toLowerCase().trim()
				}
			});
			devLog('[User Sync] Created new user in database:', userId);
		} else {
			// User exists, optionally update email if changed
			if (user.email !== email.toLowerCase().trim()) {
				user = await prisma.user.update({
					where: { id: userId },
					data: { email: email.toLowerCase().trim() }
				});
				devLog('[User Sync] Updated user email:', userId);
			}
		}

		return user;
	} catch (error) {
		// Handle unique constraint violation (race condition - user created by another request)
		if (error instanceof Error && error.message.includes('Unique constraint')) {
			devLog('[User Sync] User already exists (race condition handled):', userId);
			return prisma.user.findUnique({ where: { id: userId } });
		}
		
		console.error('[User Sync] Error syncing user to database:', error);
		throw error;
	}
}

/**
 * Check if a user exists in the database
 * 
 * @param userId - Supabase Auth user ID (UUID)
 * @returns true if user exists, false otherwise
 */
export async function userExistsInDatabase(userId: string): Promise<boolean> {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: { id: true }
	});
	return user !== null;
}
