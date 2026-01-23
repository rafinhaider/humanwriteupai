// Authentication service - server-side only
// Handles: email/password auth, Google OAuth, session management

export interface AuthUser {
	id: string;
	email: string;
	role: string;
	planId: string | null;
}

// Authentication functions will be implemented here
// - validateSession()
// - createSession()
// - destroySession()
// - hashPassword()
// - verifyPassword()
// - handleGoogleOAuth()
