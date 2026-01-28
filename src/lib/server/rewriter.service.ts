// AI Text Rewriter Service - server-side only
// NEVER expose API keys or raw vendor responses to client

import { naturalwriteHumanize, RewriterValidationError, RewriterConfigError, RewriterServiceError } from './providers/naturalwrite.rewriter';
import { checkUsageLimit, recordUsage, countWords, type UsageIdentifier } from './usage';
import { prisma } from '$lib/db/prisma';

// ============================================================================
// Types
// ============================================================================

/**
 * Rewrite mode - controls the style of rewriting
 */
export type RewriteMode = 'standard' | 'fluent' | 'formal' | 'simple' | 'creative';

/**
 * Target reading level for output
 */
export type ReadingLevel = 'elementary' | 'middle_school' | 'high_school' | 'college' | 'professional';

export interface RewriteOptions {
	/**
	 * Rewrite mode/style
	 * @default 'standard'
	 */
	mode?: RewriteMode;

	/**
	 * Whether to prioritize preserving the original meaning
	 * @default true
	 */
	preserveMeaning?: boolean;

	/**
	 * Target reading level for the output
	 * @default undefined (auto/match input)
	 */
	targetReadingLevel?: ReadingLevel;
}

export interface RewriteRequest {
	text: string;
	userId?: string;
	fingerprint?: string;
	ip: string;
	options?: RewriteOptions;
}

export interface RewriteResult {
	text: string;
}

export interface RewriteError {
	error: true;
	message: string;
	status: number;
}

// Re-export error classes for use in API routes
export { RewriterValidationError, RewriterConfigError, RewriterServiceError };

// ============================================================================
// Constants
// ============================================================================

const MIN_WORDS = 20;
const MIN_CHARS = 100;
const MAX_CHARS = 10000;

// ============================================================================
// Validation
// ============================================================================

interface ValidationResult {
	valid: true;
	text: string;
	wordCount: number;
}

interface ValidationError {
	valid: false;
	message: string;
}

/**
 * Validate input text for rewriting
 * Returns trimmed text and word count if valid
 */
function validateInput(text: unknown): ValidationResult | ValidationError {
	// Check type
	if (typeof text !== 'string') {
		return {
			valid: false,
			message: 'Text must be a string.'
		};
	}

	// Trim whitespace
	const trimmed = text.trim();

	// Check non-empty
	if (trimmed.length === 0) {
		return {
			valid: false,
			message: 'Please provide some text to rewrite.'
		};
	}

	// Check minimum characters
	if (trimmed.length < MIN_CHARS) {
		return {
			valid: false,
			message: `Text must be at least ${MIN_CHARS} characters. You provided ${trimmed.length} characters.`
		};
	}

	// Check maximum characters
	if (trimmed.length > MAX_CHARS) {
		return {
			valid: false,
			message: `Text must not exceed ${MAX_CHARS.toLocaleString()} characters. You provided ${trimmed.length.toLocaleString()} characters.`
		};
	}

	// Count words
	const wordCount = countWords(trimmed);

	// Check minimum words
	if (wordCount < MIN_WORDS) {
		return {
			valid: false,
			message: `Text must be at least ${MIN_WORDS} words. You provided ${wordCount} words.`
		};
	}

	return {
		valid: true,
		text: trimmed,
		wordCount
	};
}

// ============================================================================
// History Logging
// ============================================================================

/**
 * Log rewrite result to history for authenticated users
 * Non-blocking - failures are logged but don't affect the response
 */
async function logRewriteHistory(
	userId: string,
	inputText: string,
	outputText: string,
	wordCount: number,
	mode: string
): Promise<void> {
	try {
		await prisma.rewriteHistory.create({
			data: {
				userId,
				inputText,
				outputText,
				wordCount,
				mode
			}
		});
	} catch (error) {
		console.error('[RewriterService] Failed to log rewrite history:', error);
	}
}

// ============================================================================
// Main Service Function
// ============================================================================

/**
 * Rewrite text using AI humanization service
 *
 * Flow:
 * 1. Validate input (string, trimmed, non-empty, >= 20 words, >= 100 chars, <= 10000 chars)
 * 2. Count words accurately
 * 3. Check usage limits BEFORE vendor call
 * 4. Call NaturalWrite humanize API
 * 5. Log usage AFTER success only
 * 6. Return rewritten text
 *
 * @returns RewriteResult on success, RewriteError on failure
 */
export async function rewriteText(request: RewriteRequest): Promise<RewriteResult | RewriteError> {
	const { text, userId, fingerprint, ip } = request;

	// Step 1: Validate input
	const validation = validateInput(text);
	if (!validation.valid) {
		return {
			error: true,
			message: validation.message,
			status: 400
		};
	}

	const { text: validatedText, wordCount } = validation;

	// Step 2: Build usage identifier
	// Requires userId - guest access has been removed
	const identifier: UsageIdentifier = { userId };

	// Validate identifier - userId is required
	if (!userId) {
		return {
			error: true,
			message: 'Unable to identify user. Please try again.',
			status: 400
		};
	}

	// Step 3: Check usage limits BEFORE making vendor call
	const usageCheck = await checkUsageLimit(identifier, wordCount);
	if (!usageCheck.allowed) {
		// Return 403 Forbidden for usage cap (429 reserved for burst rate limiting)
		return {
			error: true,
			message: usageCheck.message || 'Usage limit exceeded.',
			status: 403
		};
	}

	// Step 4: Call vendor API
	let rewrittenText: string;
	try {
		rewrittenText = await naturalwriteHumanize(validatedText);
	} catch (error) {
		// Map provider errors to appropriate HTTP status codes
		if (error instanceof RewriterValidationError) {
			return {
				error: true,
				message: error.message,
				status: 400
			};
		}

		if (error instanceof RewriterConfigError) {
			// Log internally but return generic message
			console.error('[RewriterService] Config error:', error.message);
			return {
				error: true,
				message: error.message,
				status: 503
			};
		}

		if (error instanceof RewriterServiceError) {
			return {
				error: true,
				message: error.message,
				status: 503
			};
		}

		// Unknown error - log and return generic message
		console.error('[RewriterService] Unexpected error:', error);
		return {
			error: true,
			message: 'An unexpected error occurred. Please try again.',
			status: 500
		};
	}

	// Step 5: Log usage AFTER successful vendor call only
	try {
		await recordUsage(identifier, wordCount);
	} catch (usageError) {
		// Log but don't fail the request - user already got their result
		console.error('[RewriterService] Failed to record usage:', usageError);
	}

	// Step 6: Log history for authenticated users
	if (userId) {
		const mode = request.options?.mode ?? 'standard';
		// Non-blocking - don't await
		logRewriteHistory(userId, validatedText, rewrittenText, wordCount, mode);
	}

	// Step 7: Return rewritten text
	return {
		text: rewrittenText
	};
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard to check if result is an error
 */
export function isRewriteError(result: RewriteResult | RewriteError): result is RewriteError {
	return 'error' in result && result.error === true;
}
