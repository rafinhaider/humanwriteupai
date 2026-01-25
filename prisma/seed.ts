/**
 * Prisma Seed Script - Plan Table Setup
 * 
 * This script creates/updates Plan records with Stripe Price ID mappings.
 * Safe to rerun (uses upsert by stripePriceId for paid plans, by name for free plan).
 * 
 * IMPORTANT: Before running this script:
 * 1. Create your products and prices in Stripe Dashboard
 * 2. Copy the Price IDs (e.g., "price_xxxxx")
 * 3. Set environment variables:
 *    - STRIPE_PRICE_PRO_MONTHLY
 *    - STRIPE_PRICE_PRO_YEARLY (optional)
 * 
 * Run with: npx prisma db seed
 * Or manually: npx tsx prisma/seed.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ============================================================================
// Plan Definitions
// ============================================================================

interface PlanDefinition {
  name: string;
  monthlyWordLimit: number;
  price: number; // in cents
  stripePriceId: string | null;
  stripeProductId?: string | null;
}

/**
 * Get plan definitions from environment variables
 * The free plan has no Stripe mapping; paid plans require price IDs
 */
function getPlanDefinitions(): PlanDefinition[] {
  const plans: PlanDefinition[] = [];

  // Free plan - always present, no Stripe mapping
  plans.push({
    name: 'Free',
    monthlyWordLimit: 500, // 500 words per month for free tier
    price: 0,
    stripePriceId: null,
    stripeProductId: null,
  });

  // Pro Monthly plan
  const proMonthlyPriceId = process.env.STRIPE_PRICE_PRO_MONTHLY;
  if (proMonthlyPriceId) {
    plans.push({
      name: 'Pro Monthly',
      monthlyWordLimit: 50000,
      price: 1900, // $19.00 in cents
      stripePriceId: proMonthlyPriceId,
      stripeProductId: process.env.STRIPE_PRODUCT_PRO || null,
    });
  } else {
    console.warn('[Seed] STRIPE_PRICE_PRO_MONTHLY not set - skipping Pro Monthly plan');
  }

  // Pro Yearly plan (optional)
  const proYearlyPriceId = process.env.STRIPE_PRICE_PRO_YEARLY;
  if (proYearlyPriceId) {
    plans.push({
      name: 'Pro Yearly',
      monthlyWordLimit: 50000,
      price: 19000, // $190.00/year in cents
      stripePriceId: proYearlyPriceId,
      stripeProductId: process.env.STRIPE_PRODUCT_PRO || null,
    });
  }

  return plans;
}

// ============================================================================
// Seed Functions
// ============================================================================

/**
 * Upsert a single plan
 * - For free plan: upsert by name
 * - For paid plans: upsert by stripePriceId
 */
async function upsertPlan(plan: PlanDefinition): Promise<void> {
  if (plan.stripePriceId) {
    // Paid plan: upsert by stripePriceId
    await prisma.plan.upsert({
      where: { stripePriceId: plan.stripePriceId },
      update: {
        name: plan.name,
        monthlyWordLimit: plan.monthlyWordLimit,
        price: plan.price,
        stripeProductId: plan.stripeProductId,
      },
      create: {
        name: plan.name,
        monthlyWordLimit: plan.monthlyWordLimit,
        price: plan.price,
        stripePriceId: plan.stripePriceId,
        stripeProductId: plan.stripeProductId,
      },
    });
    console.log(`[Seed] Upserted plan: ${plan.name} (${plan.stripePriceId})`);
  } else {
    // Free plan: find by name or create
    const existingFree = await prisma.plan.findFirst({
      where: {
        stripePriceId: null,
        price: 0,
      },
    });

    if (existingFree) {
      await prisma.plan.update({
        where: { id: existingFree.id },
        data: {
          name: plan.name,
          monthlyWordLimit: plan.monthlyWordLimit,
        },
      });
      console.log(`[Seed] Updated free plan: ${plan.name}`);
    } else {
      await prisma.plan.create({
        data: {
          name: plan.name,
          monthlyWordLimit: plan.monthlyWordLimit,
          price: plan.price,
          stripePriceId: null,
          stripeProductId: null,
        },
      });
      console.log(`[Seed] Created free plan: ${plan.name}`);
    }
  }
}

/**
 * Main seed function
 */
async function main(): Promise<void> {
  console.log('[Seed] Starting plan seeding...');
  
  const plans = getPlanDefinitions();
  console.log(`[Seed] Found ${plans.length} plan definitions`);

  for (const plan of plans) {
    await upsertPlan(plan);
  }

  // List all plans after seeding
  const allPlans = await prisma.plan.findMany({
    orderBy: { price: 'asc' },
  });
  
  console.log('\n[Seed] Current plans in database:');
  for (const p of allPlans) {
    console.log(`  - ${p.name}: ${p.price / 100} USD, ${p.monthlyWordLimit} words/month`);
    console.log(`    stripePriceId: ${p.stripePriceId || '(none)'}`);
  }

  console.log('\n[Seed] Seeding complete!');
}

// ============================================================================
// Run
// ============================================================================

main()
  .catch((e) => {
    console.error('[Seed] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
