-- Migration: Add Stripe mapping fields to Plan model
-- This enables deterministic plan assignment based on Stripe Price ID

-- AlterTable: Add Stripe mapping fields to Plan
ALTER TABLE "Plan" ADD COLUMN "stripePriceId" TEXT;
ALTER TABLE "Plan" ADD COLUMN "stripeProductId" TEXT;

-- CreateIndex: Unique constraint on stripePriceId (one plan per price)
CREATE UNIQUE INDEX "Plan_stripePriceId_key" ON "Plan"("stripePriceId");

-- CreateIndex: Unique constraint on stripeProductId (one plan per product)
CREATE UNIQUE INDEX "Plan_stripeProductId_key" ON "Plan"("stripeProductId");

-- CreateIndex: Index on stripePriceId for fast lookups
CREATE INDEX "Plan_stripePriceId_idx" ON "Plan"("stripePriceId");

-- AlterEnum: Add new subscription statuses
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'UNPAID';
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'INCOMPLETE';
