# Supabase Auth Migration Notes

## Migration Overview

This document tracks the migration from custom email+password authentication to Supabase Auth.

**Architecture Decision:**
- Users may log in immediately after registration
- Users are RESTRICTED until their email is verified
- AI tools require authentication AND email verification (guest access removed)

## Checklist

### Phase 0: Project Safety
- [x] Create branch: `supabase-auth-migration`
- [x] Verify app runs unchanged
- [x] Add MIGRATION_NOTES.md

### Phase 1: Supabase Setup
- [x] Install @supabase/supabase-js (already installed)
- [x] Add environment variables (PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY)
- [x] Create `src/lib/supabase/client.ts` (browser-safe)
- [x] Create `src/lib/supabase/server.ts` (server-only)

### Phase 2: Session Context
- [x] Update `hooks.server.ts` to read Supabase session from cookies
- [x] Add `isEmailVerified` to locals.user
- [x] Update `src/app.d.ts` accordingly

### Phase 3: Auth Flows
- [x] Create `/auth/register` route
- [x] Create `/auth/login` route
- [x] Create `/auth/logout` route
- [x] Create `/auth/callback` route (for email verification & OAuth)
- [x] Remove custom password hashing
- [x] Remove custom email sending

### Phase 4: Check Email UX
- [x] Create `/check-email` page
- [x] Show user email
- [x] Implement resend verification email
- [x] Add rate limiting for resends
- [x] Handle logged-out users

### Phase 5: Page Access Control
- [x] Protect `/dashboard` - redirect unverified to `/check-email`
- [x] Protect `/account` - redirect unverified to `/check-email`
- [x] Protect `/billing` - redirect unverified to `/check-email`
- [x] Ensure noindex on protected pages

### Phase 6: API Access Control
- [x] Block unverified users from `/api/stripe/*`
- [x] Block unverified users from billing mutations
- [x] Return 403 with verification message

### Phase 7: AI Tools Authentication Required
- [x] Update `/api/rewrite` - require authentication + verification
- [x] Update `/api/detect` - require authentication + verification
- [x] Centralize verification check logic in `auth-guard.ts`
- [x] Show login/verification prompts on AI tool pages

### Phase 8: Prisma Cleanup
- [x] Deprecate `passwordHash` column (renamed to password_hash_deprecated)
- [x] Deprecate `googleId` column (renamed to google_id_deprecated)
- [x] Remove `Session` model (Supabase manages sessions)
- [x] Keep: usage, billing, subscriptions, history

### Phase 9: UI Polish
- [x] Add verification banner to `/ai-rewriter`
- [x] Add verification banner to `/ai-detector`
- [x] Banner text: "Verify your email to unlock full access, history, and billing."
- [x] Ensure SEO not affected

### Phase 10: Documentation
- [x] Add inline comments stating Supabase Auth authority
- [x] Document email verification requirement
- [x] Document Google users are verified by default
- [x] Document AI tools require authentication + verification

## Key Rules (Non-Negotiable)

1. **Supabase Auth is the ONLY source of truth for authentication**
2. **Supabase handles email verification entirely**
3. **NEVER implement custom email verification tokens**
4. **NEVER hash or store passwords yourself**
5. **NEVER expose SUPABASE_SERVICE_ROLE_KEY to the client**
6. **NEVER block public SEO pages**
7. **NEVER block Google OAuth users (treat as verified)**
8. **ALL auth logic must be server-side**
9. **Prisma must NOT store auth state**

## Verification Source

- `user.email_confirmed_at` from Supabase
- Google OAuth users: always treated as verified
- `isEmailVerified = email_confirmed_at !== null || provider is OAuth (google)`

## User Identity

- Supabase `user.id` is the canonical user ID
- Prisma uses Supabase `user.id` as a foreign key reference

## Required Environment Variables

```env
# Public (safe for client-side)
PUBLIC_SUPABASE_URL=your-supabase-project-url
PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
PUBLIC_SITE_URL=http://localhost:5173

# Private (server-side only - NEVER expose to client)
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

## Route Structure

### Auth Routes (new)
- `/auth/register` - User registration with Supabase
- `/auth/login` - User login with Supabase (email/password + Google OAuth)
- `/auth/logout` - User logout
- `/auth/callback` - OAuth and email verification callback

### Legacy Routes (redirects)
- `/login` - Redirects to `/auth/login`
- `/logout` - Redirects to `/auth/logout` (after signing out)

### Protected Routes (require verified email)
- `/dashboard` - User dashboard
- `/account` - Account settings
- `/billing` - Billing management

### Public Routes (SEO pages)
- `/` - Home
- `/ai-rewriter` - AI Text Rewriter (shows login/verification prompt if not authorized)
- `/ai-detector` - AI Detector (shows login/verification prompt if not authorized)
- `/pricing` - Pricing page
- `/blog/*` - Blog pages
- `/faq` - FAQ page

## Access Control Summary

| User State | AI Tools | Dashboard | Billing | History |
|------------|----------|-----------|---------|---------|
| Guest (not logged in) | ❌ → Login | ❌ → Login | ❌ → Login | ❌ |
| Logged in, NOT verified | ❌ → Verify Email | ❌ → Check Email | ❌ → Check Email | ❌ |
| Logged in, verified | ✅ User limits (500/day free) | ✅ | ✅ | ✅ |
| Google OAuth | ✅ User limits | ✅ | ✅ | ✅ |

## Files Changed/Created

### New Files
- `src/lib/supabase/client.ts` - Browser-safe Supabase client
- `src/lib/supabase/server.ts` - Server-side Supabase client
- `src/lib/supabase/index.ts` - Module exports
- `src/lib/server/auth-guard.ts` - Auth protection helpers
- `src/routes/auth/register/+page.server.ts` - Register server logic
- `src/routes/auth/register/+page.svelte` - Register UI
- `src/routes/auth/login/+page.server.ts` - Login server logic
- `src/routes/auth/login/+page.svelte` - Login UI
- `src/routes/auth/logout/+page.server.ts` - Logout logic
- `src/routes/auth/callback/+server.ts` - Auth callback handler
- `src/routes/check-email/+page.server.ts` - Check email server logic
- `src/routes/check-email/+page.svelte` - Check email UI
- `prisma/migrations/20260124000000_supabase_auth_migration/migration.sql` - Schema migration

### Modified Files
- `src/hooks.server.ts` - Now uses Supabase for session validation
- `src/app.d.ts` - Added isEmailVerified, supabase client to Locals
- `src/routes/+layout.server.ts` - Updated with documentation
- `src/routes/dashboard/+layout.server.ts` - Now requires email verification
- `src/routes/account/+page.server.ts` - Now requires email verification
- `src/routes/billing/+page.server.ts` - Now requires email verification
- `src/routes/api/stripe/checkout/+server.ts` - Now requires email verification
- `src/routes/api/stripe/portal/+server.ts` - Now requires email verification
- `src/routes/api/rewrite/+server.ts` - Requires authentication + verification
- `src/routes/api/detect/+server.ts` - Requires authentication + verification
- `src/routes/api/usage/+server.ts` - Requires authentication + verification
- `src/routes/ai-rewriter/+page.server.ts` - Passes access state
- `src/routes/ai-rewriter/+page.svelte` - Shows login/verification prompt if not authorized
- `src/routes/ai-detector/+page.server.ts` - Passes access state
- `src/routes/ai-detector/+page.svelte` - Shows login/verification prompt if not authorized
- `src/routes/login/+page.server.ts` - Now redirects to /auth/login
- `src/routes/logout/+page.server.ts` - Now uses Supabase signOut
- `src/lib/server/index.ts` - Exports auth-guard instead of old auth
- `prisma/schema.prisma` - Deprecated auth fields, removed Session model

### Deleted Files
- `src/lib/server/auth.ts` - Replaced by Supabase Auth
- `src/routes/login/+page.svelte` - Replaced by /auth/login
- `src/routes/api/auth/+server.ts` - Replaced by Supabase Auth
- `src/routes/api/auth/google/+server.ts` - Replaced by Supabase Auth
- `src/routes/api/auth/google/callback/+server.ts` - Replaced by Supabase Auth

## Post-Migration Steps

1. **Configure Supabase Project:**
   - Enable Email provider in Authentication > Providers
   - Enable Google OAuth provider (optional)
   - Configure email templates in Authentication > Email Templates
   - Set Site URL in Authentication > URL Configuration

2. **Apply Database Migration:**
   ```bash
   npx prisma migrate deploy
   ```

3. **Test All Auth Flows:**
   - Email registration
   - Email login
   - Email verification (check inbox)
   - Google OAuth (if enabled)
   - Logout
   - Protected route access
   - AI tools require login + verification

4. **Monitor:**
   - Check Supabase Dashboard for auth events
   - Monitor for any auth-related errors in logs
