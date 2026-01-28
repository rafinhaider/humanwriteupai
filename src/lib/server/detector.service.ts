// AI Detector Service - server-side only
// NEVER expose API keys, raw vendor responses, or pass/fail labels
// NEVER promise or claim accuracy

import { naturalwriteDetect, DetectorValidationError, DetectorConfigError, DetectorServiceError } from './providers/naturalwrite.detector';
import { checkUsageLimit, recordUsage, countWords, getUserType, type UsageIdentifier } from './usage';
import { prisma } from '$lib/db/prisma';

// ============================================================================
// Types
// ============================================================================

export interface DetectRequest {
	text: string;
	userId?: string;
	fingerprint?: string;
	ip: string;
}

export interface DetectResult {
	percentage: number; // 0-100 only
	explanation: string;
}

export interface DetectError {
	error: true;
	message: string;
	status: number;
}

// Re-export error classes for use in API routes
export { DetectorValidationError, DetectorConfigError, DetectorServiceError };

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
 * Validate input text for detection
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
			message: 'Please provide some text to analyze.'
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
// Explanation Generation
// ============================================================================

/**
 * Generate a neutral, non-judgmental explanation based on percentage
 * NEVER returns pass/fail labels or claims accuracy
 */
function generateExplanation(percentage: number): string {
	// All explanations are informational only - never definitive
	if (percentage <= 15) {
		return 'The text shows patterns typically associated with human writing.';
	}
	if (percentage <= 35) {
		return 'The text shows mostly patterns associated with human writing, with some elements that may appear in AI-generated content.';
	}
	if (percentage <= 55) {
		return 'The text shows a mix of patterns found in both human and AI-generated writing.';
	}
	if (percentage <= 75) {
		return 'The text shows some patterns often associated with AI-generated content.';
	}
	if (percentage <= 90) {
		return 'The text shows patterns frequently associated with AI-generated content.';
	}
	return 'The text shows patterns commonly associated with AI-generated content.';
}

// ============================================================================
// History Logging
// ============================================================================

/**
 * Log detection result to history for paid users only
 * Non-blocking - failures are logged but don't affect the response
 */
async function logDetectionHistory(userId: string, percentage: number): Promise<void> {
	try {
		await prisma.detectionHistory.create({
			data: {
				userId,
				percentage
			}
		});
	} catch (error) {
		// Log but don't fail the request
		console.error('[DetectorService] Failed to log detection history:', error);
	}
}

// ============================================================================
// Main Service Function
// ============================================================================

/**
 * Detect AI-generated content in text
 *
 * Flow:
 * 1. Validate input (string, trimmed, non-empty, >= 20 words, >= 100 chars, <= 10000 chars)
 * 2. Count words accurately
 * 3. Check usage limits BEFORE vendor call
 * 4. Call NaturalWrite detect API
 * 5. Normalize response to percentage (0-100) and explanation
 * 6. Log usage AFTER success only
 * 7. Log history for paid users only
 * 8. Return percentage and explanation
 *
 * NEVER:
 * - Return raw vendor response
 * - Return pass/fail labels
 * - Promise or claim accuracy
 *
 * @returns DetectResult on success, DetectError on failure
 */
export async function detectAI(request: DetectRequest): Promise<DetectResult | DetectError> {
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
	let score: number;
	try {
		score = await naturalwriteDetect(validatedText);
		console.log('[DetectorService] Score from provider:', score);
	} catch (error) {
		// Map provider errors to appropriate HTTP status codes
		if (error instanceof DetectorValidationError) {
			return {
				error: true,
				message: error.message,
				status: 400
			};
		}

		if (error instanceof DetectorConfigError) {
			// Log internally but return generic message
			console.error('[DetectorService] Config error:', error.message);
			return {
				error: true,
				message: error.message,
				status: 503
			};
		}

		if (error instanceof DetectorServiceError) {
			return {
				error: true,
				message: error.message,
				status: 503
			};
		}

		// Unknown error - log and return generic message
		console.error('[DetectorService] Unexpected error:', error);
		return {
			error: true,
			message: 'An unexpected error occurred. Please try again.',
			status: 500
		};
	}

	// Step 5: Normalize score (0-1) to percentage (0-100)
	const percentage = Math.round(score * 100);
	const explanation = generateExplanation(percentage);
	console.log('[DetectorService] Returning percentage:', percentage, 'explanation:', explanation);

	// Step 6: Log usage AFTER successful vendor call only
	try {
		await recordUsage(identifier, wordCount);
	} catch (usageError) {
		// Log but don't fail the request - user already got their result
		console.error('[DetectorService] Failed to record usage:', usageError);
	}

	// Step 7: Log history for paid users only
	if (userId) {
		const userType = await getUserType(userId);
		if (userType === 'paid') {
			// Non-blocking - don't await
			logDetectionHistory(userId, percentage);
		}
	}

	// Step 8: Return percentage and explanation
	return {
		percentage,
		explanation
	};
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard to check if result is an error
 */
export function isDetectError(result: DetectResult | DetectError): result is DetectError {
	return 'error' in result && result.error === true;
}
