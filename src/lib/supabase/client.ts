/**
 * Supabase Client (Browser-Safe)
 * 
 * This module provides the browser-safe Supabase client for client-side operations.
 * 
 * IMPORTANT:
 * - Only PUBLIC_* environment variables are used here
 * - NEVER import SUPABASE_SERVICE_ROLE_KEY in this file
 * - This client is safe to use in browser/client code
 * 
 * Supabase Auth is the ONLY source of truth for authentication.
 */

import { createBrowserClient } from '@supabase/ssr';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';

/**
 * Create a Supabase client for browser/client-side usage.
 * Uses the anon key which has Row Level Security (RLS) policies applied.
 */
export function createClient() {
	return createBrowserClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY);
}
