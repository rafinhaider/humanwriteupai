// Rate limiting service - server-side only
// Protects against abuse and spam with sliding window rate limiting
// This is BURST rate limiting (requests per minute), separate from USAGE limits (words per day/month)

// ============================================================================
// Configuration
// ============================================================================

const WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS = 10; // 10 requests per minute per key

// ============================================================================
// Types
// ============================================================================

export interface RateLimitResult {
	allowed: boolean;
	remaining: number;
	resetAt: Date;
	retryAfterMs?: number;
}

interface RateLimitEntry {
	timestamps: number[]; // Timestamps of requests within the window
}

// ============================================================================
// In-Memory Store
// ============================================================================

// In-memory store for rate limiting
// In production, use Redis for distributed rate limiting across instances
const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup interval to prevent memory leaks
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Start the cleanup timer (called on first use)
 */
function ensureCleanupTimer(): void {
	if (cleanupTimer === null) {
		cleanupTimer = setInterval(() => {
			const now = Date.now();
			const cutoff = now - WINDOW_MS;

			for (const [key, entry] of rateLimitStore.entries()) {
				// Remove timestamps outside the window
				entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

				// Remove entry if no timestamps remain
				if (entry.timestamps.length === 0) {
					rateLimitStore.delete(key);
				}
			}
		}, CLEANUP_INTERVAL_MS);

		// Don't block process exit
		if (cleanupTimer.unref) {
			cleanupTimer.unref();
		}
	}
}

// ============================================================================
// Core Functions
// ============================================================================

/**
 * Generate a rate limit key from locals
 * Uses userId for authenticated users, fingerprint for rate limiting fallback
 */
export function getRateLimitKey(locals: App.Locals, endpoint: string): string {
	const identifier = locals.user?.id || locals.fingerprint || locals.ip;
	return `${endpoint}:${identifier}`;
}

/**
 * Check if a request is allowed under rate limits
 * Uses sliding window algorithm
 */
export function checkRateLimit(key: string): RateLimitResult {
	ensureCleanupTimer();

	const now = Date.now();
	const windowStart = now - WINDOW_MS;

	// Get or create entry
	let entry = rateLimitStore.get(key);
	if (!entry) {
		entry = { timestamps: [] };
		rateLimitStore.set(key, entry);
	}

	// Filter to only timestamps within the window
	entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

	// Check if under limit
	const currentCount = entry.timestamps.length;
	const allowed = currentCount < MAX_REQUESTS;
	const remaining = Math.max(0, MAX_REQUESTS - currentCount - (allowed ? 1 : 0));

	// Calculate reset time (when oldest request expires from window)
	let resetAt: Date;
	let retryAfterMs: number | undefined;

	if (entry.timestamps.length > 0) {
		const oldestTimestamp = entry.timestamps[0];
		resetAt = new Date(oldestTimestamp + WINDOW_MS);
		if (!allowed) {
			retryAfterMs = oldestTimestamp + WINDOW_MS - now;
		}
	} else {
		resetAt = new Date(now + WINDOW_MS);
	}

	// Record this request if allowed
	if (allowed) {
		entry.timestamps.push(now);
	}

	return {
		allowed,
		remaining,
		resetAt,
		retryAfterMs
	};
}

/**
 * Get current rate limit status without recording a request
 */
export function getRateLimitStatus(key: string): RateLimitResult {
	const now = Date.now();
	const windowStart = now - WINDOW_MS;

	const entry = rateLimitStore.get(key);
	if (!entry) {
		return {
			allowed: true,
			remaining: MAX_REQUESTS,
			resetAt: new Date(now + WINDOW_MS)
		};
	}

	// Filter to only timestamps within the window
	const validTimestamps = entry.timestamps.filter((ts) => ts > windowStart);
	const currentCount = validTimestamps.length;
	const allowed = currentCount < MAX_REQUESTS;
	const remaining = Math.max(0, MAX_REQUESTS - currentCount);

	let resetAt: Date;
	if (validTimestamps.length > 0) {
		resetAt = new Date(validTimestamps[0] + WINDOW_MS);
	} else {
		resetAt = new Date(now + WINDOW_MS);
	}

	return {
		allowed,
		remaining,
		resetAt
	};
}

/**
 * Create a rate limit error response with proper headers
 */
export function createRateLimitResponse(result: RateLimitResult): Response {
	const retryAfter = result.retryAfterMs
		? Math.ceil(result.retryAfterMs / 1000)
		: 60;

	return new Response(
		JSON.stringify({
			error: 'Too many requests. Please slow down.',
			retryAfterSeconds: retryAfter
		}),
		{
			status: 429,
			headers: {
				'Content-Type': 'application/json',
				'Retry-After': String(retryAfter),
				'X-RateLimit-Limit': String(MAX_REQUESTS),
				'X-RateLimit-Remaining': String(result.remaining),
				'X-RateLimit-Reset': result.resetAt.toISOString()
			}
		}
	);
}

// ============================================================================
// Convenience Function for API Routes
// ============================================================================

/**
 * Check rate limit and return error response if exceeded
 * Returns null if allowed, Response if rate limited
 */
export function enforceRateLimit(locals: App.Locals, endpoint: string): Response | null {
	const key = getRateLimitKey(locals, endpoint);
	const result = checkRateLimit(key);

	if (!result.allowed) {
		return createRateLimitResponse(result);
	}

	return null;
}
