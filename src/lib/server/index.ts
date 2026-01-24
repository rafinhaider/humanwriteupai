/**
 * Server Services Exports
 * 
 * These modules are server-side only - never import in client code.
 * 
 * Authentication is handled by Supabase Auth (see $lib/supabase).
 * 
 * Auth utilities:
 * - auth.ts: Redirect-based guards for page routes (+page.server.ts, +layout.server.ts)
 * - auth-guard.ts: JSON response guards for API routes (+server.ts)
 */

// Auth protection helpers for page routes (redirect-based)
export * from './auth';

// Auth protection helpers for API routes (JSON response-based)
export * from './auth-guard';

// Application services
export * from './usage';
export * from './rateLimit';
export * from './rewriter.service';
export * from './detector.service';
export * from './billing';
