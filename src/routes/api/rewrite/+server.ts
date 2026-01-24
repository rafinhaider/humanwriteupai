/**
 * POST /api/rewrite - AI Text Rewriter
 * 
 * Access Control (OPTION A - Guest Fallback):
 * - Guest (not logged in) → use fingerprint for tracking, guest limits
 * - Logged in + NOT verified → TREAT AS GUEST (fingerprint, guest limits, no history)
 * - Logged in + verified → normal user flow (userId, user limits, history)
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Unverified users operate in Guest mode for AI tools.
 */

import type { RequestHandler } from './$types';
import { rewriteText, isRewriteError, type RewriteMode, type ReadingLevel } from '$lib/server/rewriter.service';
import { enforceRateLimit } from '$lib/server/rateLimit';
import { getEffectiveIdentifier } from '$lib/server/auth-guard';

// ============================================================================
// Constants
// ============================================================================

const VALID_MODES: RewriteMode[] = ['standard', 'fluent', 'formal', 'simple', 'creative'];
const VALID_READING_LEVELS: ReadingLevel[] = ['elementary', 'middle_school', 'high_school', 'college', 'professional'];

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * Validate and sanitize request body
 */
function validateRequestBody(body: unknown): {
	valid: true;
	text: string;
	mode: RewriteMode;
	preserveMeaning: boolean;
	targetReadingLevel?: ReadingLevel;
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

	// Validate optional mode field
	let mode: RewriteMode = 'standard';
	if ('mode' in data && data.mode !== undefined && data.mode !== null) {
		if (typeof data.mode !== 'string') {
			return { valid: false, message: 'Field "mode" must be a string.' };
		}
		if (!VALID_MODES.includes(data.mode as RewriteMode)) {
			return {
				valid: false,
				message: `Invalid mode. Must be one of: ${VALID_MODES.join(', ')}`
			};
		}
		mode = data.mode as RewriteMode;
	}

	// Validate optional preserveMeaning field
	let preserveMeaning = true;
	if ('preserveMeaning' in data && data.preserveMeaning !== undefined && data.preserveMeaning !== null) {
		if (typeof data.preserveMeaning !== 'boolean') {
			return { valid: false, message: 'Field "preserveMeaning" must be a boolean.' };
		}
		preserveMeaning = data.preserveMeaning;
	}

	// Validate optional targetReadingLevel field
	let targetReadingLevel: ReadingLevel | undefined;
	if ('targetReadingLevel' in data && data.targetReadingLevel !== undefined && data.targetReadingLevel !== null) {
		if (typeof data.targetReadingLevel !== 'string') {
			return { valid: false, message: 'Field "targetReadingLevel" must be a string.' };
		}
		if (!VALID_READING_LEVELS.includes(data.targetReadingLevel as ReadingLevel)) {
			return {
				valid: false,
				message: `Invalid targetReadingLevel. Must be one of: ${VALID_READING_LEVELS.join(', ')}`
			};
		}
		targetReadingLevel = data.targetReadingLevel as ReadingLevel;
	}

	return {
		valid: true,
		text: data.text,
		mode,
		preserveMeaning,
		targetReadingLevel
	};
}

// ============================================================================
// POST /api/rewrite
// ============================================================================

/**
 * POST /api/rewrite - Server-side AI text rewriter endpoint
 *
 * Request body:
 * {
 *   text: string (required)
 *   mode?: 'standard' | 'fluent' | 'formal' | 'simple' | 'creative'
 *   preserveMeaning?: boolean
 *   targetReadingLevel?: 'elementary' | 'middle_school' | 'high_school' | 'college' | 'professional'
 * }
 *
 * Response (success):
 * { text: string }
 *
 * Response (error):
 * { error: string }
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	// 1. Check burst rate limit (10 req/min)
	const rateLimitResponse = enforceRateLimit(locals, 'rewrite');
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

	const { text, mode, preserveMeaning, targetReadingLevel } = validation;

	// 4. Get effective identifier (handles guest fallback for unverified users)
	// OPTION A: Unverified users are treated as guests
	const identifier = getEffectiveIdentifier(locals);

	// 5. Call rewriter service
	// The service handles: input validation, usage limit checks, vendor API call, usage logging
	const result = await rewriteText({
		text,
		userId: identifier.userId,
		fingerprint: identifier.fingerprint,
		ip: locals.ip,
		options: {
			mode,
			preserveMeaning,
			targetReadingLevel
		}
	});

	// 6. Return response
	if (isRewriteError(result)) {
		return new Response(
			JSON.stringify({ error: result.message }),
			{
				status: result.status,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	// Success - return only the rewritten text
	return new Response(
		JSON.stringify({ text: result.text }),
		{
			status: 200,
			headers: { 'Content-Type': 'application/json' }
		}
	);
};
