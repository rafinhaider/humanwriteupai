// NaturalWrite Detector API Provider - server-side only
// NEVER expose API keys or raw vendor responses to client

import { AI_DETECTOR_API_KEY, AI_DETECTOR_API_BASE_URL } from '$env/static/private';

// ============================================================================
// Types
// ============================================================================

interface NaturalWriteDetectRequest {
	content: string;
}

interface NaturalWriteDetectResponse {
	score: number; // 0-1 range
}

// ============================================================================
// Error Classes
// ============================================================================

export class DetectorValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'DetectorValidationError';
	}
}

export class DetectorConfigError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'DetectorConfigError';
	}
}

export class DetectorServiceError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'DetectorServiceError';
	}
}

// ============================================================================
// Constants
// ============================================================================

const REQUEST_TIMEOUT_MS = 20000; // 20 seconds timeout for API calls

// ============================================================================
// Provider Function
// ============================================================================

/**
 * Call NaturalWrite Detector API to analyze text for AI-generated content
 * Returns ONLY the normalized score (0-1) - never raw vendor response
 *
 * @param content - The text content to analyze
 * @returns The AI detection score (0-1, where higher = more likely AI-generated)
 * @throws DetectorValidationError for 400 errors (user input issues)
 * @throws DetectorConfigError for 401 errors (API key issues)
 * @throws DetectorServiceError for 402, 500+ errors (service issues)
 */
export async function naturalwriteDetect(content: string): Promise<number> {
	// Validate environment configuration
	if (!AI_DETECTOR_API_KEY) {
		throw new DetectorConfigError('Detector service is not configured. Please contact support.');
	}

	if (!AI_DETECTOR_API_BASE_URL) {
		throw new DetectorConfigError('Detector service is not configured. Please contact support.');
	}

	// Build request
	const url = `${AI_DETECTOR_API_BASE_URL}/api/v1/detect`;
	const requestBody: NaturalWriteDetectRequest = {
		content
	};

	// Create abort controller for timeout
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

	try {
		const response = await fetch(url, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Accept': 'application/json',
				'x-api-key': AI_DETECTOR_API_KEY
			},
			body: JSON.stringify(requestBody),
			signal: controller.signal
		});

		// Handle error responses with safe error mapping
		if (!response.ok) {
			await handleErrorResponse(response);
		}

		// Parse success response - wrap in try/catch to handle malformed JSON
		let data: unknown;
		try {
			data = await response.json();
		} catch {
			throw new DetectorServiceError('Detector service returned an invalid response. Please try again.');
		}

		// Log the actual response for debugging
		console.log('[NaturalWrite Detector] Raw response:', JSON.stringify(data));

		// Handle response - NaturalWrite returns { ai_probability: number } or { score: number }
		const responseData = data as Record<string, unknown>;
		let score: number;
		
		if (typeof responseData.score === 'number') {
			score = responseData.score;
		} else if (typeof responseData.ai_probability === 'number') {
			score = responseData.ai_probability;
		} else if (typeof responseData.aiProbability === 'number') {
			score = responseData.aiProbability;
		} else if (typeof responseData.result === 'number') {
			score = responseData.result;
		} else {
			console.error('[NaturalWrite Detector] Unknown response structure:', data);
			throw new DetectorServiceError('Detector service returned an invalid response. Please try again.');
		}

		// Validate score is in expected range (convert from percentage if needed)
		if (score > 1) {
			score = score / 100; // Convert from percentage to decimal
		}
		
		if (score < 0 || score > 1) {
			throw new DetectorServiceError('Detector service returned an invalid response. Please try again.');
		}

		console.log('[NaturalWrite Detector] Returning normalized score:', score);

		// Return ONLY the normalized score (0-1) - never the raw response
		return score;
	} catch (error) {
		// Re-throw our custom errors
		if (
			error instanceof DetectorValidationError ||
			error instanceof DetectorConfigError ||
			error instanceof DetectorServiceError
		) {
			throw error;
		}

		// Handle abort (timeout)
		if (error instanceof Error && error.name === 'AbortError') {
			throw new DetectorServiceError('Detector service timed out. Please try again with shorter text.');
		}

		// Handle network errors
		if (error instanceof TypeError) {
			throw new DetectorServiceError('Unable to reach detector service. Please try again later.');
		}

		// Generic fallback - never expose internal error details
		throw new DetectorServiceError('An unexpected error occurred. Please try again.');
	} finally {
		clearTimeout(timeoutId);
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

	switch (status) {
		case 400:
			// Validation error - provide generic user-facing message
			throw new DetectorValidationError(
				'The text could not be analyzed. Please check your input and try again.'
			);

		case 401:
			// Auth error - don't expose API key issues to user
			throw new DetectorConfigError('Detector service is temporarily unavailable. Please try again later.');

		case 402:
			// Payment/balance error - don't expose billing details
			throw new DetectorServiceError('Detector service is temporarily unavailable. Please try again later.');

		case 403:
			// Forbidden - treat similar to auth error
			throw new DetectorConfigError('Detector service is temporarily unavailable. Please try again later.');

		case 404:
			// Not found - service misconfiguration
			throw new DetectorConfigError('Detector service is not configured correctly. Please contact support.');

		case 429:
			// Rate limited
			throw new DetectorServiceError('Detector service is busy. Please try again in a few moments.');

		default:
			// 500+ and other errors - generic failure
			throw new DetectorServiceError('Detector service encountered an error. Please try again later.');
	}
}
