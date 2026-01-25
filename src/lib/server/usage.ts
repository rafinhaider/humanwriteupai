// Usage tracking service - server-side only
// Tracks word usage for authenticated users only (guest access removed)

import { prisma } from '$lib/db/prisma';
import { SubscriptionStatus } from '@prisma/client';

// ============================================================================
// Constants
// ============================================================================

const FREE_USER_MONTHLY_LIMIT = 500;

// ============================================================================
// Types
// ============================================================================

export type UserType = 'free' | 'paid';

export interface UsageStats {
	wordsUsed: number;
	wordLimit: number;
	period: 'monthly'; // All users now have monthly limits
	remaining: number;
	userType: UserType;
}

export interface UsageCheckResult {
	allowed: boolean;
	currentUsage: number;
	limit: number;
	remaining: number;
	message?: string;
}

export interface UsageIdentifier {
	userId?: string;
	fingerprint?: string;
	ip?: string;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get today's date at midnight (UTC) for usage recording
 * Usage is recorded daily but aggregated monthly
 */
function getTodayDate(): Date {
	const now = new Date();
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Normalize a date to UTC midnight
 * Used to align subscription period dates with Usage.date (@db.Date)
 */
function toUTCMidnight(date: Date): Date {
	return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Count words in a text string
 */
export function countWords(text: string): number {
	if (!text || typeof text !== 'string') return 0;
	const trimmed = text.trim();
	if (trimmed === '') return 0;
	return trimmed.split(/\s+/).length;
}

// ============================================================================
// Core Usage Functions
// ============================================================================

/**
 * Determine the user type based on their plan and subscription status
 * Note: Guest access has been removed - userId is now required
 */
export async function getUserType(userId: string): Promise<UserType> {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: {
			planId: true,
			subscription: {
				select: {
					status: true
				}
			}
		}
	});

	if (!user) {
		return 'free';
	}

	// User has no plan = Free user
	if (!user.planId) {
		return 'free';
	}

	// User has a plan but needs active subscription
	if (
		user.subscription?.status === SubscriptionStatus.ACTIVE ||
		user.subscription?.status === SubscriptionStatus.TRIALING
	) {
		return 'paid';
	}

	// Plan exists but subscription is not active = treat as free
	return 'free';
}

/**
 * Get the word limit for a user based on their type
 * Note: Guest access has been removed - userId is now required
 * All users now have monthly limits (free = 500/month, paid = plan limit/month)
 */
export async function getWordLimit(userId: string): Promise<{ limit: number; period: 'monthly' }> {
	const userType = await getUserType(userId);

	if (userType === 'free') {
		return { limit: FREE_USER_MONTHLY_LIMIT, period: 'monthly' };
	}

	// Paid user - get plan limit
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: {
			plan: {
				select: {
					monthlyWordLimit: true
				}
			}
		}
	});

	if (!user?.plan) {
		// Fallback to free limit if plan not found (shouldn't happen)
		return { limit: FREE_USER_MONTHLY_LIMIT, period: 'monthly' };
	}

	return { limit: user.plan.monthlyWordLimit, period: 'monthly' };
}

/**
 * Get the start of the current calendar month (UTC)
 */
function getMonthStartDate(): Date {
	const now = new Date();
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/**
 * Get the start of the next calendar month (UTC)
 */
function getNextMonthStartDate(): Date {
	const now = new Date();
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

/**
 * Get current usage for an authenticated user
 * Note: Guest access has been removed - userId is now required
 * All users now have monthly usage tracking
 */
export async function getCurrentUsage(identifier: UsageIdentifier): Promise<number> {
	const { userId } = identifier;

	if (!userId) {
		return 0;
	}

	// Check if paid user with subscription billing period
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: {
			planId: true,
			subscription: {
				select: {
					status: true,
					periodStart: true,
					periodEnd: true
				}
			}
		}
	});

	const isPaid =
		user?.planId &&
		(user.subscription?.status === SubscriptionStatus.ACTIVE ||
			user.subscription?.status === SubscriptionStatus.TRIALING);

	let periodStartDate: Date;
	let periodEndDate: Date;

	if (isPaid && user.subscription?.periodStart && user.subscription?.periodEnd) {
		// Paid user: use subscription billing period
		// Normalize to UTC midnight to match Usage.date (@db.Date storage)
		periodStartDate = toUTCMidnight(user.subscription.periodStart);
		periodEndDate = toUTCMidnight(user.subscription.periodEnd);
	} else {
		// Free user: use calendar month
		periodStartDate = getMonthStartDate();
		periodEndDate = getNextMonthStartDate();
	}

	// Sum usage within the period [periodStart, periodEnd)
	const usage = await prisma.usage.aggregate({
		where: {
			userId,
			date: {
				gte: periodStartDate,
				lt: periodEndDate
			}
		},
		_sum: {
			wordsUsed: true
		}
	});

	return usage._sum.wordsUsed || 0;
}

/**
 * Check if a user can use the requested number of words
 * MUST be called BEFORE making any AI API calls
 * Note: Guest access has been removed - userId is now required
 */
export async function checkUsageLimit(
	identifier: UsageIdentifier,
	requestedWords: number
): Promise<UsageCheckResult> {
	const { userId } = identifier;

	// Validate identifier - userId is required
	if (!userId) {
		return {
			allowed: false,
			currentUsage: 0,
			limit: 0,
			remaining: 0,
			message: 'Please sign in to use this feature.'
		};
	}

	// Get current usage and limit
	const [currentUsage, { limit, period }] = await Promise.all([
		getCurrentUsage(identifier),
		getWordLimit(userId)
	]);

	const remaining = Math.max(0, limit - currentUsage);
	const wouldExceed = currentUsage + requestedWords > limit;

	if (wouldExceed) {
		const userType = await getUserType(userId);
		
		let message: string;
		if (currentUsage >= limit) {
			// Already at or over limit
			message = `You've reached your monthly limit of ${limit.toLocaleString()} words. `;
			if (userType === 'free') {
				message += 'Upgrade to a paid plan for higher limits, or wait until next month.';
			} else {
				message += 'Your limit will reset at the start of your next billing period.';
			}
		} else {
			// Would exceed with this request
			message = `This request would exceed your monthly limit. `;
			message += `You have ${remaining.toLocaleString()} words remaining this month.`;
		}

		return {
			allowed: false,
			currentUsage,
			limit,
			remaining,
			message
		};
	}

	return {
		allowed: true,
		currentUsage,
		limit,
		remaining: remaining - requestedWords
	};
}

/**
 * Record word usage after a successful API call
 * Call this AFTER the AI API call succeeds
 * Uses atomic upsert for concurrency safety
 * Note: Guest access has been removed - userId is now required
 */
export async function recordUsage(
	identifier: UsageIdentifier,
	wordsUsed: number
): Promise<void> {
	const { userId } = identifier;

	if (!userId) {
		throw new Error('Cannot record usage without user ID');
	}

	const today = getTodayDate();

	// Atomic upsert for authenticated user using unique constraint
	await prisma.usage.upsert({
		where: {
			userId_date: {
				userId,
				date: today
			}
		},
		update: {
			wordsUsed: {
				increment: wordsUsed
			}
		},
		create: {
			userId,
			date: today,
			wordsUsed
		}
	});
}

/**
 * Get complete usage statistics for display purposes
 * Note: Guest access has been removed - userId is now required
 */
export async function getUsageStats(identifier: UsageIdentifier): Promise<UsageStats> {
	const { userId } = identifier;

	if (!userId) {
		// Return zeros if no userId (shouldn't happen with proper auth guards)
		return {
			wordsUsed: 0,
			wordLimit: 0,
			period: 'monthly',
			remaining: 0,
			userType: 'free'
		};
	}

	const [currentUsage, { limit, period }, userType] = await Promise.all([
		getCurrentUsage(identifier),
		getWordLimit(userId),
		getUserType(userId)
	]);

	return {
		wordsUsed: currentUsage,
		wordLimit: limit,
		period,
		remaining: Math.max(0, limit - currentUsage),
		userType
	};
}

// ============================================================================
// Convenience function for API routes
// ============================================================================

/**
 * Main entry point for usage enforcement in API routes
 * Returns an error response if usage is not allowed, or null if allowed
 */
export async function enforceUsageLimit(
	locals: App.Locals,
	text: string
): Promise<{ error: true; status: number; message: string } | { error: false; wordCount: number }> {
	const wordCount = countWords(text);

	if (wordCount === 0) {
		return {
			error: true,
			status: 400,
			message: 'Please provide some text to process.'
		};
	}

	const identifier: UsageIdentifier = {
		userId: locals.user?.id,
		fingerprint: locals.fingerprint || undefined
	};

	const check = await checkUsageLimit(identifier, wordCount);

	if (!check.allowed) {
		return {
			error: true,
			status: 429,
			message: check.message || 'Usage limit exceeded.'
		};
	}

	return {
		error: false,
		wordCount
	};
}

/**
 * Record usage after successful API call - convenience wrapper
 */
export async function recordUsageFromLocals(
	locals: App.Locals,
	wordsUsed: number
): Promise<void> {
	const identifier: UsageIdentifier = {
		userId: locals.user?.id,
		fingerprint: locals.fingerprint || undefined
	};

	await recordUsage(identifier, wordsUsed);
}
