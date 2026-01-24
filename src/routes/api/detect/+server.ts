/**
 * POST /api/detect - AI Detector
 * 
 * Access Control (OPTION A - Guest Fallback):
 * - Guest (not logged in) → use fingerprint for tracking, guest limits
 * - Logged in + NOT verified → TREAT AS GUEST (fingerprint, guest limits, no history)
 * - Logged in + verified → normal user flow (userId, user limits, history)
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Unverified users operate in Guest mode for AI tools.
 * 
 * IMPORTANT: AI detection tools are experimental and inconsistent.
 * Results are informational only. NEVER return pass/fail labels.
 * NEVER promise or claim accuracy.
 */

import type { RequestHandler } from './$types';
import { detectAI, isDetectError } from '$lib/server/detector.service';
import { enforceRateLimit } from '$lib/server/rateLimit';
import { getEffectiveIdentifier } from '$lib/server/auth-guard';

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * Validate and sanitize request body
 */
function validateRequestBody(body: unknown): {
	valid: true;
	text: string;
} | {
	valid: false;
	message: string;
} {
	// Check body is an object
	if (!body || typeof body !== 'object') {
		return { valid: false, message: 'Request body must be a JSON object.' };
	}

	const data = body as Record<string, unknown>;

	// Validate required text field
	if (!('text' in data)) {
		return { valid: false, message: 'Missing required field: text' };
	}

	if (typeof data.text !== 'string') {
		return { valid: false, message: 'Field "text" must be a string.' };
	}

	return {
		valid: true,
		text: data.text
	};
}

// ============================================================================
// POST /api/detect
// ============================================================================

/**
 * POST /api/detect - Server-side AI detector endpoint
 *
 * Request body:
 * { text: string }
 *
 * Response (success):
 * {
 *   percentage: number (0-100),
 *   explanation: string,
 *   disclaimer: string
 * }
 *
 * Response (error):
 * { error: string }
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	// 1. Check burst rate limit (10 req/min)
	const rateLimitResponse = enforceRateLimit(locals, 'detect');
	if (rateLimitResponse) {
		return rateLimitResponse;
	}

	// 2. Parse JSON body
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return new Response(
			JSON.stringify({ error: 'Invalid JSON in request body.' }),
			{
				status: 400,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	// 3. Validate request body
	const validation = validateRequestBody(body);
	if (!validation.valid) {
		return new Response(
			JSON.stringify({ error: validation.message }),
			{
				status: 400,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	const { text } = validation;

	// 4. Get effective identifier (handles guest fallback for unverified users)
	// OPTION A: Unverified users are treated as guests
	const identifier = getEffectiveIdentifier(locals);

	// 5. Call detector service
	// The service handles: input validation, usage limit checks, vendor API call, usage logging, history for paid users
	const result = await detectAI({
		text,
		userId: identifier.userId,
		fingerprint: identifier.fingerprint,
		ip: locals.ip
	});

	// 6. Return response
	if (isDetectError(result)) {
		return new Response(
			JSON.stringify({ error: result.message }),
			{
				status: result.status,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	// Success - return percentage, explanation, and mandatory disclaimer
	// NEVER return pass/fail labels or claim accuracy
	return new Response(
		JSON.stringify({
			percentage: result.percentage,
			explanation: result.explanation,
			disclaimer: 'AI detection tools are experimental and inconsistent. Results are informational only and should not be used as definitive proof.'
		}),
		{
			status: 200,
			headers: { 'Content-Type': 'application/json' }
		}
	);
};
