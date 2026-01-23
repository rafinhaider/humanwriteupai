// Usage tracking service - server-side only
// Tracks word usage for guests and authenticated users

import { prisma } from '$lib/db/prisma';
import { SubscriptionStatus } from '@prisma/client';

// ============================================================================
// Constants
// ============================================================================

const GUEST_DAILY_LIMIT = 300;
const FREE_USER_DAILY_LIMIT = 500;

// ============================================================================
// Types
// ============================================================================

export type UserType = 'guest' | 'free' | 'paid';

export interface UsageStats {
	wordsUsed: number;
	wordLimit: number;
	period: 'daily' | 'monthly';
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
 * Get today's date at midnight (UTC) for daily usage tracking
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
 */
export async function getUserType(userId: string | null): Promise<UserType> {
	if (!userId) {
		return 'guest';
	}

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
		return 'guest';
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
 */
export async function getWordLimit(userId: string | null): Promise<{ limit: number; period: 'daily' | 'monthly' }> {
	const userType = await getUserType(userId);

	if (userType === 'guest') {
		return { limit: GUEST_DAILY_LIMIT, period: 'daily' };
	}

	if (userType === 'free') {
		return { limit: FREE_USER_DAILY_LIMIT, period: 'daily' };
	}

	// Paid user - get plan limit
	const user = await prisma.user.findUnique({
		where: { id: userId! },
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
		return { limit: FREE_USER_DAILY_LIMIT, period: 'daily' };
	}

	return { limit: user.plan.monthlyWordLimit, period: 'monthly' };
}

/**
 * Get current usage for a user or guest
 */
export async function getCurrentUsage(identifier: UsageIdentifier): Promise<number> {
	const { userId, fingerprint } = identifier;

	if (userId) {
		// Check if paid user with monthly billing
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

		if (isPaid && user.subscription?.periodStart && user.subscription?.periodEnd) {
			// Paid user: sum usage within current billing period [periodStart, periodEnd)
			// Normalize to UTC midnight to match Usage.date (@db.Date storage)
			const periodStartDate = toUTCMidnight(user.subscription.periodStart);
			const periodEndDate = toUTCMidnight(user.subscription.periodEnd);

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
		} else {
			// Free user: daily usage
			const today = getTodayDate();

			const usage = await prisma.usage.findUnique({
				where: {
					userId_date: {
						userId,
						date: today
					}
				},
				select: {
					wordsUsed: true
				}
			});

			return usage?.wordsUsed || 0;
		}
	}

	// Guest: daily usage by fingerprint
	if (fingerprint) {
		const today = getTodayDate();

		const usage = await prisma.usage.findUnique({
			where: {
				fingerprint_date: {
					fingerprint,
					date: today
				}
			},
			select: {
				wordsUsed: true
			}
		});

		return usage?.wordsUsed || 0;
	}

	return 0;
}

/**
 * Check if a user/guest can use the requested number of words
 * MUST be called BEFORE making any AI API calls
 */
export async function checkUsageLimit(
	identifier: UsageIdentifier,
	requestedWords: number
): Promise<UsageCheckResult> {
	const { userId, fingerprint } = identifier;

	// Validate identifier
	if (!userId && !fingerprint) {
		return {
			allowed: false,
			currentUsage: 0,
			limit: 0,
			remaining: 0,
			message: 'Unable to identify user. Please try again.'
		};
	}

	// Get current usage and limit
	const [currentUsage, { limit, period }] = await Promise.all([
		getCurrentUsage(identifier),
		getWordLimit(userId || null)
	]);

	const remaining = Math.max(0, limit - currentUsage);
	const wouldExceed = currentUsage + requestedWords > limit;

	if (wouldExceed) {
		const userType = await getUserType(userId || null);
		const periodText = period === 'daily' ? 'today' : 'this billing period';
		
		let message: string;
		if (currentUsage >= limit) {
			// Already at or over limit
			message = `You've reached your ${period} limit of ${limit.toLocaleString()} words. `;
			if (userType === 'guest') {
				message += 'Sign up for a free account to get more words!';
			} else if (userType === 'free') {
				message += 'Upgrade to a paid plan for higher limits.';
			} else {
				message += 'Your limit will reset at the start of your next billing period.';
			}
		} else {
			// Would exceed with this request
			message = `This request would exceed your ${period} limit. `;
			message += `You have ${remaining.toLocaleString()} words remaining ${periodText}.`;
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
 */
export async function recordUsage(
	identifier: UsageIdentifier,
	wordsUsed: number
): Promise<void> {
	const { userId, fingerprint } = identifier;

	if (!userId && !fingerprint) {
		throw new Error('Cannot record usage without user ID or fingerprint');
	}

	const today = getTodayDate();

	if (userId) {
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
	} else if (fingerprint) {
		// Atomic upsert for guest using unique constraint
		await prisma.usage.upsert({
			where: {
				fingerprint_date: {
					fingerprint,
					date: today
				}
			},
			update: {
				wordsUsed: {
					increment: wordsUsed
				}
			},
			create: {
				fingerprint,
				date: today,
				wordsUsed
			}
		});
	}
}

/**
 * Get complete usage statistics for display purposes
 */
export async function getUsageStats(identifier: UsageIdentifier): Promise<UsageStats> {
	const { userId } = identifier;

	const [currentUsage, { limit, period }, userType] = await Promise.all([
		getCurrentUsage(identifier),
		getWordLimit(userId || null),
		getUserType(userId || null)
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
