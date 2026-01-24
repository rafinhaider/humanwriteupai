/**
 * Server Services Exports
 * 
 * These modules are server-side only - never import in client code.
 * 
 * Authentication is handled by Supabase Auth (see $lib/supabase).
 * The auth-guard module provides helper functions for route protection.
 */

// Auth protection helpers (replaces old custom auth)
export * from './auth-guard';

// Application services
export * from './usage';
export * from './rateLimit';
export * from './rewriter.service';
export * from './detector.service';
export * from './billing';
