/**
 * Supabase Module Exports
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 * Email verification is mandatory for full access.
 * Google users are verified by default.
 */

// Client-side (browser-safe)
export { createClient } from './client';

// Server-side only
export { createServerSupabaseClient, createAdminClient, isEmailVerified } from './server';
export type { SupabaseAuthUser } from './server';
