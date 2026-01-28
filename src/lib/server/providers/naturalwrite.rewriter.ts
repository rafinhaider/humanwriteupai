// NaturalWrite Humanize API Provider - server-side only
// NEVER expose API keys or raw vendor responses to client

import { AI_REWRITER_API_KEY, AI_REWRITER_API_BASE_URL } from '$env/static/private';

// ============================================================================
// Types
// ============================================================================

interface NaturalWriteRequest {
	content: string;
	style: 'default' | 'custom';
}

interface NaturalWriteSuccessResponse {
	output: string;
}

// ============================================================================
// Error Classes
// ============================================================================

export class RewriterValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'RewriterValidationError';
	}
}

export class RewriterConfigError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'RewriterConfigError';
	}
}

export class RewriterServiceError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'RewriterServiceError';
	}
}

// ============================================================================
// Constants
// ============================================================================

const REQUEST_TIMEOUT_MS = 60000; // 60 seconds timeout for API calls

// ============================================================================
// Provider Function
// ============================================================================

/**
 * Call NaturalWrite Humanize API to rewrite text
 * Returns ONLY the output string - never raw vendor response
 *
 * @param content - The text content to humanize
 * @returns The humanized/rewritten text
 * @throws RewriterValidationError for 400 errors (user input issues)
 * @throws RewriterConfigError for 401 errors (API key issues)
 * @throws RewriterServiceError for 402, 500+ errors (service issues)
 */
export async function naturalwriteHumanize(content: string): Promise<string> {
	// Validate environment configuration
	if (!AI_REWRITER_API_KEY) {
		throw new RewriterConfigError('Rewriter service is not configured. Please contact support.');
	}

	if (!AI_REWRITER_API_BASE_URL) {
		throw new RewriterConfigError('Rewriter service is not configured. Please contact support.');
	}

	// Build request
	const url = `${AI_REWRITER_API_BASE_URL}/api/v1/humanize`;
	const requestBody: NaturalWriteRequest = {
		content,
		style: 'default' // MVP: always use default style
	};

	// Create abort controller for timeout
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

	try {
		const response = await fetch(url, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-api-key': AI_REWRITER_API_KEY
			},
			body: JSON.stringify(requestBody),
			signal: controller.signal
		});

		clearTimeout(timeoutId);

		// Handle error responses with safe error mapping
		if (!response.ok) {
			await handleErrorResponse(response);
		}

		// Parse success response
		const data = (await response.json()) as NaturalWriteSuccessResponse;

		// Validate response structure
		if (!data || typeof data.output !== 'string') {
			throw new RewriterServiceError('Rewriter service returned an invalid response. Please try again.');
		}

		// Return ONLY the output string - never the raw response
		return data.output;
	} catch (error) {
		clearTimeout(timeoutId);

		// Re-throw our custom errors
		if (
			error instanceof RewriterValidationError ||
			error instanceof RewriterConfigError ||
			error instanceof RewriterServiceError
		) {
			throw error;
		}

		// Handle abort (timeout)
		if (error instanceof Error && error.name === 'AbortError') {
			throw new RewriterServiceError('Rewriter service timed out. Please try again with shorter text.');
		}

		// Handle network errors
		if (error instanceof TypeError) {
			throw new RewriterServiceError('Unable to reach rewriter service. Please try again later.');
		}

		// Generic fallback - never expose internal error details
		throw new RewriterServiceError('An unexpected error occurred. Please try again.');
	}
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Map HTTP error responses to safe, user-facing errors
 * Never exposes internal details, vendor messages, or balance information
 */
async function handleErrorResponse(response: Response): Promise<never> {
	const status = response.status;
	
	// Log the actual status for debugging
	console.error(`[NaturalWrite] API error - Status: ${status}`);

	switch (status) {
		case 400:
			// Validation error - provide generic user-facing message
			throw new RewriterValidationError(
				'The text could not be processed. Please check your input and try again.'
			);

		case 401:
			// Auth error - don't expose API key issues to user
			throw new RewriterConfigError('Rewriter service is temporarily unavailable. Please try again later.');

		case 402:
			// Payment/balance error - don't expose billing details
			throw new RewriterServiceError('Rewriter service is temporarily unavailable. Please try again later.');

		case 403:
			// Forbidden - treat similar to auth error
			throw new RewriterConfigError('Rewriter service is temporarily unavailable. Please try again later.');

		case 404:
			// Not found - service misconfiguration
			throw new RewriterConfigError('Rewriter service is not configured correctly. Please contact support.');

		case 429:
			// Rate limited
			throw new RewriterServiceError('Rewriter service is busy. Please try again in a few moments.');

		default:
			// 500+ and other errors - generic failure
			throw new RewriterServiceError('Rewriter service encountered an error. Please try again later.');
	}
}
