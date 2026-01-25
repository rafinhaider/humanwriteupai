# Stripe Subscription Setup Guide

This document explains how to set up and manage Stripe subscriptions for HumanWriteup.

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Stripe        │────▶│   Webhook       │────▶│   Database      │
│   Dashboard     │     │   Handler       │     │   (Plans,       │
│   (Prices)      │     │                 │     │    Subscriptions│
└─────────────────┘     └─────────────────┘     │    Users)       │
                                                └─────────────────┘
```

**Key Principle**: The `Plan.stripePriceId` is the **single source of truth** for mapping Stripe subscriptions to application plans. The webhook handler uses this to deterministically assign the correct plan.

## Initial Setup

### 1. Create Products and Prices in Stripe

1. Log into [Stripe Dashboard](https://dashboard.stripe.com)
2. Go to **Products** → **Add Product**
3. Create your subscription products:

**Example: Pro Plan**
- Name: "Pro"
- Description: "50,000 words per month"
- Pricing:
  - Monthly: $19/month (recurring)
  - Yearly: $190/year (recurring) - optional

4. **Copy the Price IDs** (e.g., `price_1ABC123...`)

### 2. Set Environment Variables

Add these to your `.env` file:

```bash
# Required
STRIPE_SECRET_KEY=sk_test_...        # From Stripe Dashboard → Developers → API keys
STRIPE_WEBHOOK_SECRET=whsec_...      # From Stripe Dashboard → Developers → Webhooks

# Plan Price IDs (get from Stripe Dashboard → Products)
STRIPE_PRICE_PRO_MONTHLY=price_xxxxx   # Required for Pro Monthly
STRIPE_PRICE_PRO_YEARLY=price_yyyyy    # Optional for Pro Yearly

# Optional: Product ID for reference
STRIPE_PRODUCT_PRO=prod_zzzzz
```

### 3. Run Database Migration

```bash
# Apply the migration
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate
```

### 4. Seed the Plan Table

The seed script creates Plan rows with the correct `stripePriceId` mapping:

```bash
# Seed with environment variables
npm run db:seed
```

This will:
- Create/update a "Free" plan (no stripePriceId)
- Create/update "Pro Monthly" plan with `STRIPE_PRICE_PRO_MONTHLY`
- Create/update "Pro Yearly" plan with `STRIPE_PRICE_PRO_YEARLY` (if set)

### 5. Configure Webhook Endpoint

1. Go to **Stripe Dashboard** → **Developers** → **Webhooks**
2. Click **Add endpoint**
3. Enter your webhook URL: `https://yourdomain.com/api/stripe/webhook`
4. Select events to listen for:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
5. Copy the **Signing secret** and add it as `STRIPE_WEBHOOK_SECRET`

For local development, use Stripe CLI:

```bash
# Install Stripe CLI: https://stripe.com/docs/stripe-cli
stripe listen --forward-to localhost:5173/api/stripe/webhook
```

## How Plan Assignment Works

### Subscription Flow

```
1. User clicks "Subscribe" → /api/stripe/checkout
2. Checkout session created with priceId + userId metadata
3. User completes payment on Stripe
4. Stripe sends webhook events
5. Webhook handler:
   a. Extracts Price ID from subscription
   b. Looks up Plan by stripePriceId (EXACT match)
   c. If found: assigns Plan to User
   d. If NOT found: logs error, marks subscription as INCOMPLETE
```

### Critical: No "Pick Any Plan" Logic

The previous bug assigned "any plan with price > 0" regardless of what was purchased. This is **completely removed**.

Now the webhook uses **deterministic mapping**:

```typescript
// CORRECT - Find exact plan by Stripe Price ID
const plan = await prisma.plan.findUnique({
  where: { stripePriceId: priceId }
});

// If not found, DO NOT fall back to any other plan!
if (!plan) {
  console.error(`No Plan found for Price ID ${priceId}`);
  // User stays on current plan (or free)
}
```

### Handling Missing Plan Mapping

If a subscription's Price ID doesn't match any Plan:

1. **Error is logged** with clear message and the Price ID
2. **Subscription is marked as INCOMPLETE** in database
3. **User is NOT upgraded** (stays on current plan)
4. **Manual fix required**: Either add the Plan with correct `stripePriceId`, or run the seed script

## Adding New Plans

### Step-by-Step

1. **Create in Stripe Dashboard**:
   - Add new product/price
   - Copy the Price ID

2. **Update Environment Variables**:
   ```bash
   STRIPE_PRICE_ENTERPRISE_MONTHLY=price_newprice123
   ```

3. **Update Seed Script** (`prisma/seed.ts`):
   ```typescript
   const enterprisePriceId = process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY;
   if (enterprisePriceId) {
     plans.push({
       name: 'Enterprise Monthly',
       monthlyWordLimit: 200000,
       price: 9900, // $99 in cents
       stripePriceId: enterprisePriceId,
     });
   }
   ```

4. **Run Seed**:
   ```bash
   npm run db:seed
   ```

5. **Verify** in Prisma Studio:
   ```bash
   npx prisma studio
   ```

## Subscription Statuses

| Status | Description | User Access |
|--------|-------------|-------------|
| `ACTIVE` | Subscription is active and paid | Full plan access |
| `TRIALING` | In trial period | Full plan access |
| `PAST_DUE` | Payment failed, grace period | Limited access (app decides) |
| `UNPAID` | Payment failed, no longer in grace | Downgraded to free |
| `CANCELLED` | Subscription cancelled | Downgraded to free |
| `INCOMPLETE` | Plan mapping failed | Current plan (needs fix) |

## Cancellation and Downgrades

When a subscription is cancelled or deleted:

1. Subscription status → `CANCELLED`
2. User's `planId` → Free plan ID (or `null`)
3. User loses paid features immediately (or at period end if `cancelAtPeriodEnd`)

## Testing Checklist

### Prerequisites
- [ ] `STRIPE_SECRET_KEY` set (test mode)
- [ ] `STRIPE_WEBHOOK_SECRET` set
- [ ] `STRIPE_PRICE_PRO_MONTHLY` set to a test price
- [ ] Database migrated (`npx prisma migrate deploy`)
- [ ] Plans seeded (`npm run db:seed`)

### Test New Subscription
1. [ ] Create a test user account
2. [ ] Go to billing page, click subscribe
3. [ ] Use Stripe test card: `4242 4242 4242 4242`
4. [ ] Complete checkout
5. [ ] Verify in database:
   - [ ] `User.planId` matches the correct Plan
   - [ ] `Subscription` row created with correct `stripeSubscriptionId`
   - [ ] `Subscription.status` is `ACTIVE`
   - [ ] `Subscription.priceId` matches Stripe Price ID

### Test Webhook Idempotency
1. [ ] In Stripe Dashboard, resend the same webhook event
2. [ ] Verify it returns 200 with `"status": "already_processed"`
3. [ ] Verify no duplicate updates in database

### Test Cancellation
1. [ ] Cancel subscription via Stripe Dashboard or billing portal
2. [ ] Verify `Subscription.status` → `CANCELLED`
3. [ ] Verify `User.planId` → Free plan ID

### Test Payment Failure
1. [ ] Use Stripe CLI to trigger `invoice.payment_failed`
2. [ ] Verify `Subscription.status` → `PAST_DUE` or `UNPAID`
3. [ ] If `UNPAID`, verify user downgraded to free

### Test Missing Plan Mapping
1. [ ] Create a test price in Stripe that's NOT in your Plan table
2. [ ] Subscribe with that price
3. [ ] Verify:
   - [ ] Error logged with the Price ID
   - [ ] `Subscription.status` → `INCOMPLETE`
   - [ ] User is NOT upgraded (stays on previous plan)

## Troubleshooting

### "No Plan found for Price ID"

**Cause**: The Stripe Price ID doesn't match any `Plan.stripePriceId` in database.

**Fix**:
1. Check your `.env` has the correct `STRIPE_PRICE_*` variables
2. Run `npm run db:seed` to create/update plans
3. Or manually insert: `INSERT INTO "Plan" (id, name, ..., "stripePriceId") VALUES (...)`

### Subscription Created but User Not Upgraded

**Cause**: Usually plan mapping failure.

**Fix**:
1. Check server logs for "PLAN_MAPPING_FAILED" errors
2. Check `Subscription.status` - if `INCOMPLETE`, fix the plan mapping
3. After fixing, you may need to manually update `User.planId`

### Duplicate Webhook Processing

**Cause**: Stripe retries webhooks on non-200 responses.

**Verify**: Check `StripeEvent` table for duplicate event IDs. The handler should return 200 for already-processed events.

### User Has Subscription but planId is NULL

**Cause**: Plan mapping failed during subscription creation.

**Fix**:
1. Find the `Subscription.priceId` for that user
2. Ensure a Plan exists with that `stripePriceId`
3. Manually update `User.planId` to the correct Plan

## Security Considerations

- **Webhook signature verification**: Always enabled via `STRIPE_WEBHOOK_SECRET`
- **Server-side only**: Stripe secret key never exposed to client
- **Idempotent handling**: `StripeEvent` table prevents double-processing
- **No client-trusted data**: Price IDs computed server-side, not from request body
