// Authentication service - server-side only
// Handles: email/password auth, session management
// Uses secure server-side sessions with HTTP-only cookies

import { prisma } from '$lib/db/prisma';
import type { Cookies } from '@sveltejs/kit';
import type { Role } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';

// ============================================================================
// Types
// ============================================================================

export interface AuthUser {
	id: string;
	email: string;
	role: Role;
	planId: string | null;
}

export interface AuthResult {
	success: boolean;
	user?: AuthUser;
	error?: string;
}

// Session cookie name
const SESSION_COOKIE_NAME = 'session';
const SESSION_DURATION_DAYS = 30;

// ============================================================================
// Password Hashing (server-side only)
// Using crypto for secure password hashing when Supabase is not configured
// ============================================================================

/**
 * Hash a password using SHA-256 with salt
 * Note: In production, Supabase handles this. This is a fallback.
 */
function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
	const actualSalt = salt || randomBytes(16).toString('hex');
	const hash = createHash('sha256')
		.update(password + actualSalt)
		.digest('hex');
	return { hash, salt: actualSalt };
}

/**
 * Verify a password against a stored hash
 */
function verifyPassword(password: string, storedHash: string): boolean {
	// Format: salt:hash
	const [salt, hash] = storedHash.split(':');
	if (!salt || !hash) return false;
	
	const { hash: computedHash } = hashPassword(password, salt);
	return computedHash === hash;
}

/**
 * Create a password hash string for storage
 */
function createPasswordHash(password: string): string {
	const { hash, salt } = hashPassword(password);
	return `${salt}:${hash}`;
}

// ============================================================================
// Session Management
// ============================================================================

/**
 * Generate a secure session ID
 */
function generateSessionId(): string {
	return randomBytes(32).toString('hex');
}

/**
 * Create a new session for a user
 */
async function createSession(userId: string): Promise<string> {
	const sessionId = generateSessionId();
	const expiresAt = new Date();
	expiresAt.setDate(expiresAt.getDate() + SESSION_DURATION_DAYS);

	await prisma.session.create({
		data: {
			id: sessionId,
			userId,
			expiresAt
		}
	});

	return sessionId;
}

/**
 * Set the session cookie
 */
function setSessionCookie(cookies: Cookies, sessionId: string): void {
	const expiresAt = new Date();
	expiresAt.setDate(expiresAt.getDate() + SESSION_DURATION_DAYS);

	cookies.set(SESSION_COOKIE_NAME, sessionId, {
		path: '/',
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'lax',
		expires: expiresAt
	});
}

/**
 * Clear the session cookie
 */
function clearSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

/**
 * Get session ID from cookies
 */
function getSessionId(cookies: Cookies): string | null {
	return cookies.get(SESSION_COOKIE_NAME) || null;
}

// ============================================================================
// Auth Functions
// ============================================================================

/**
 * Register a new user with email and password
 */
export async function register(
	email: string,
	password: string,
	cookies: Cookies
): Promise<AuthResult> {
	// Validate inputs
	if (!email || !password) {
		return { success: false, error: 'Email and password are required' };
	}

	email = email.toLowerCase().trim();

	// Validate email format
	const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	if (!emailRegex.test(email)) {
		return { success: false, error: 'Invalid email format' };
	}

	// Validate password strength
	if (password.length < 8) {
		return { success: false, error: 'Password must be at least 8 characters' };
	}

	try {
		// Check if user already exists
		const existingUser = await prisma.user.findUnique({
			where: { email }
		});

		if (existingUser) {
			return { success: false, error: 'An account with this email already exists' };
		}

		// Create password hash
		const passwordHash = createPasswordHash(password);

		// Create user
		const user = await prisma.user.create({
			data: {
				email,
				passwordHash
			},
			select: {
				id: true,
				email: true,
				role: true,
				planId: true
			}
		});

		// Create session
		const sessionId = await createSession(user.id);
		setSessionCookie(cookies, sessionId);

		return {
			success: true,
			user: {
				id: user.id,
				email: user.email,
				role: user.role,
				planId: user.planId
			}
		};
	} catch (error) {
		console.error('[Auth] Registration error:', error);
		return { success: false, error: 'Failed to create account. Please try again.' };
	}
}

/**
 * Log in a user with email and password
 */
export async function login(
	email: string,
	password: string,
	cookies: Cookies
): Promise<AuthResult> {
	// Validate inputs
	if (!email || !password) {
		return { success: false, error: 'Email and password are required' };
	}

	email = email.toLowerCase().trim();

	try {
		// Find user
		const user = await prisma.user.findUnique({
			where: { email },
			select: {
				id: true,
				email: true,
				passwordHash: true,
				role: true,
				planId: true
			}
		});

		if (!user) {
			return { success: false, error: 'Invalid email or password' };
		}

		// Check if user has a password (might be OAuth only)
		if (!user.passwordHash) {
			return { success: false, error: 'Please use Google to sign in to this account' };
		}

		// Verify password
		if (!verifyPassword(password, user.passwordHash)) {
			return { success: false, error: 'Invalid email or password' };
		}

		// Create session
		const sessionId = await createSession(user.id);
		setSessionCookie(cookies, sessionId);

		return {
			success: true,
			user: {
				id: user.id,
				email: user.email,
				role: user.role,
				planId: user.planId
			}
		};
	} catch (error) {
		console.error('[Auth] Login error:', error);
		return { success: false, error: 'Failed to sign in. Please try again.' };
	}
}

/**
 * Log out the current user
 */
export async function logout(cookies: Cookies): Promise<void> {
	const sessionId = getSessionId(cookies);

	if (sessionId) {
		// Delete session from database
		try {
			await prisma.session.delete({
				where: { id: sessionId }
			});
		} catch {
			// Session might not exist, that's okay
		}
	}

	// Clear cookie
	clearSessionCookie(cookies);
}

/**
 * Validate a session and return the user
 * Called on every request in hooks.server.ts
 */
export async function validateSession(cookies: Cookies): Promise<AuthUser | null> {
	const sessionId = getSessionId(cookies);

	if (!sessionId) {
		return null;
	}

	try {
		// Find session with user
		const session = await prisma.session.findUnique({
			where: { id: sessionId },
			include: {
				user: {
					select: {
						id: true,
						email: true,
						role: true,
						planId: true
					}
				}
			}
		});

		// Check if session exists and is not expired
		if (!session || session.expiresAt < new Date()) {
			// Clean up expired session
			if (session) {
				await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
			}
			clearSessionCookie(cookies);
			return null;
		}

		// Refresh session if it's more than halfway expired
		const halfwayDate = new Date(session.expiresAt);
		halfwayDate.setDate(halfwayDate.getDate() - SESSION_DURATION_DAYS / 2);
		
		if (new Date() > halfwayDate) {
			const newExpiresAt = new Date();
			newExpiresAt.setDate(newExpiresAt.getDate() + SESSION_DURATION_DAYS);
			
			await prisma.session.update({
				where: { id: sessionId },
				data: { expiresAt: newExpiresAt }
			});
			
			setSessionCookie(cookies, sessionId);
		}

		return {
			id: session.user.id,
			email: session.user.email,
			role: session.user.role,
			planId: session.user.planId
		};
	} catch (error) {
		console.error('[Auth] Session validation error:', error);
		return null;
	}
}

/**
 * Get a user by ID (for internal use)
 */
export async function getUserById(userId: string): Promise<AuthUser | null> {
	try {
		const user = await prisma.user.findUnique({
			where: { id: userId },
			select: {
				id: true,
				email: true,
				role: true,
				planId: true
			}
		});

		return user;
	} catch {
		return null;
	}
}

/**
 * Get or create a user by email (for OAuth flows)
 */
export async function getOrCreateUserByEmail(
	email: string,
	googleId?: string
): Promise<AuthUser | null> {
	email = email.toLowerCase().trim();

	try {
		// Try to find existing user
		let user = await prisma.user.findUnique({
			where: { email },
			select: {
				id: true,
				email: true,
				role: true,
				planId: true,
				googleId: true
			}
		});

		if (user) {
			// Update googleId if provided and not set
			if (googleId && !user.googleId) {
				await prisma.user.update({
					where: { id: user.id },
					data: { googleId }
				});
			}
			return {
				id: user.id,
				email: user.email,
				role: user.role,
				planId: user.planId
			};
		}

		// Create new user
		user = await prisma.user.create({
			data: {
				email,
				googleId
			},
			select: {
				id: true,
				email: true,
				role: true,
				planId: true,
				googleId: true
			}
		});

		return {
			id: user.id,
			email: user.email,
			role: user.role,
			planId: user.planId
		};
	} catch (error) {
		console.error('[Auth] Get/create user error:', error);
		return null;
	}
}

/**
 * Create a session for a user (used by OAuth flows)
 */
export async function createSessionForUser(
	userId: string,
	cookies: Cookies
): Promise<boolean> {
	try {
		const sessionId = await createSession(userId);
		setSessionCookie(cookies, sessionId);
		return true;
	} catch (error) {
		console.error('[Auth] Create session error:', error);
		return false;
	}
}

/**
 * Clean up expired sessions (can be called periodically)
 */
export async function cleanupExpiredSessions(): Promise<number> {
	try {
		const result = await prisma.session.deleteMany({
			where: {
				expiresAt: { lt: new Date() }
			}
		});
		return result.count;
	} catch {
		return 0;
	}
}

// ============================================================================
// Google OAuth
// ============================================================================

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || 'http://localhost:5173';

// OAuth state cookie for CSRF protection
const OAUTH_STATE_COOKIE = 'oauth_state';
const OAUTH_REDIRECT_COOKIE = 'oauth_redirect';

/**
 * Check if Google OAuth is configured
 */
export function isGoogleOAuthConfigured(): boolean {
	return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
}

/**
 * Generate OAuth state for CSRF protection
 */
function generateOAuthState(): string {
	return randomBytes(32).toString('hex');
}

/**
 * Get Google OAuth authorization URL
 */
export function getGoogleAuthUrl(cookies: Cookies, redirectTo?: string): string | null {
	if (!GOOGLE_CLIENT_ID) {
		console.error('[Auth] Google OAuth not configured: missing GOOGLE_CLIENT_ID');
		return null;
	}

	const state = generateOAuthState();
	const redirectUri = `${PUBLIC_SITE_URL}/api/auth/google/callback`;

	// Store state in cookie for CSRF verification
	cookies.set(OAUTH_STATE_COOKIE, state, {
		path: '/',
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'lax',
		maxAge: 60 * 10 // 10 minutes
	});

	// Store redirect destination
	if (redirectTo) {
		cookies.set(OAUTH_REDIRECT_COOKIE, redirectTo, {
			path: '/',
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production',
			sameSite: 'lax',
			maxAge: 60 * 10
		});
	}

	const params = new URLSearchParams({
		client_id: GOOGLE_CLIENT_ID,
		redirect_uri: redirectUri,
		response_type: 'code',
		scope: 'openid email profile',
		state,
		access_type: 'offline',
		prompt: 'select_account'
	});

	return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Exchange authorization code for tokens and get user info
 */
export async function handleGoogleCallback(
	code: string,
	state: string,
	cookies: Cookies
): Promise<AuthResult> {
	// Verify state for CSRF protection
	const storedState = cookies.get(OAUTH_STATE_COOKIE);
	if (!storedState || storedState !== state) {
		return { success: false, error: 'Invalid OAuth state. Please try again.' };
	}

	// Clear state cookie
	cookies.delete(OAUTH_STATE_COOKIE, { path: '/' });

	if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
		return { success: false, error: 'Google OAuth is not configured' };
	}

	const redirectUri = `${PUBLIC_SITE_URL}/api/auth/google/callback`;

	try {
		// Exchange code for tokens
		const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body: new URLSearchParams({
				code,
				client_id: GOOGLE_CLIENT_ID,
				client_secret: GOOGLE_CLIENT_SECRET,
				redirect_uri: redirectUri,
				grant_type: 'authorization_code'
			})
		});

		if (!tokenResponse.ok) {
			const error = await tokenResponse.text();
			console.error('[Auth] Google token exchange failed:', error);
			return { success: false, error: 'Failed to authenticate with Google' };
		}

		const tokens = await tokenResponse.json();

		// Get user info from Google
		const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
			headers: {
				Authorization: `Bearer ${tokens.access_token}`
			}
		});

		if (!userInfoResponse.ok) {
			console.error('[Auth] Failed to get Google user info');
			return { success: false, error: 'Failed to get user information from Google' };
		}

		const googleUser = await userInfoResponse.json();

		if (!googleUser.email) {
			return { success: false, error: 'No email address associated with Google account' };
		}

		// Get or create user (links by email if user already exists)
		const user = await getOrCreateUserByEmail(googleUser.email, googleUser.id);

		if (!user) {
			return { success: false, error: 'Failed to create user account' };
		}

		// Create session using the same system as email/password
		const sessionCreated = await createSessionForUser(user.id, cookies);

		if (!sessionCreated) {
			return { success: false, error: 'Failed to create session' };
		}

		// Clear redirect cookie and return it
		const redirectTo = cookies.get(OAUTH_REDIRECT_COOKIE);
		cookies.delete(OAUTH_REDIRECT_COOKIE, { path: '/' });

		return {
			success: true,
			user
		};
	} catch (error) {
		console.error('[Auth] Google OAuth error:', error);
		return { success: false, error: 'An error occurred during Google sign-in' };
	}
}

/**
 * Get the stored OAuth redirect destination
 */
export function getOAuthRedirect(cookies: Cookies): string {
	const redirect = cookies.get(OAUTH_REDIRECT_COOKIE);
	cookies.delete(OAUTH_REDIRECT_COOKIE, { path: '/' });
	return redirect || '/dashboard';
}
