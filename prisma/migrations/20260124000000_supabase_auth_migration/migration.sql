-- Migration: Supabase Auth Migration
-- 
-- This migration transitions from custom email/password authentication to Supabase Auth.
-- 
-- Changes:
-- 1. Rename auth-related columns to deprecated (if they exist)
-- 2. Drop the Session table (Supabase manages sessions)
-- 3. Drop EmailVerificationToken table if it exists
--
-- Supabase Auth is now the ONLY source of truth for:
-- - User authentication
-- - Password management  
-- - Email verification
-- - OAuth providers
-- - Session management

-- Rename passwordHash to deprecated (only if it exists)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'User' AND column_name = 'passwordHash'
    ) THEN
        ALTER TABLE "User" RENAME COLUMN "passwordHash" TO "password_hash_deprecated";
    END IF;
END $$;

-- Rename googleId to deprecated (only if it exists)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'User' AND column_name = 'googleId'
    ) THEN
        ALTER TABLE "User" RENAME COLUMN "googleId" TO "google_id_deprecated";
    END IF;
END $$;

-- Drop Session table (Supabase handles sessions now)
DROP TABLE IF EXISTS "Session" CASCADE;

-- Drop EmailVerificationToken table if it exists (Supabase handles email verification)
DROP TABLE IF EXISTS "EmailVerificationToken" CASCADE;

-- Note: User.id will now store Supabase user IDs (UUIDs)
-- Existing users will need to be migrated or re-registered
