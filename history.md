# History Feature Implementation Guide

This document provides detailed instructions for implementing user activity history (rewriter and detector usage) storage and display in the dashboard.

---

## Current State Analysis

### Database (Prisma Schema)

**DetectionHistory Model (Existing but Incomplete):**
```prisma
model DetectionHistory {
  id         String   @id @default(cuid())
  userId     String
  percentage Int
  createdAt  DateTime @default(now())

  user User @relation(fields: [userId], references: [id])

  @@index([userId])
}
```
- Missing: input text that was analyzed
- Only stores the detection percentage, not what was detected

**RewriteHistory Model:** Does NOT exist

### Services

**detector.service.ts:**
- Has `logDetectionHistory()` function (lines 151-163)
- Only logs for PAID users (lines 284-290)
- Only stores userId and percentage (no input text)

**rewriter.service.ts:**
- No history logging functionality at all

### Dashboard

**+page.svelte (lines 27-38):**
- Has UI sections for both histories with placeholder data
- Expected data structure:
  ```typescript
  rewriteHistory: Array<{ id, preview, wordCount, createdAt }>
  detectionHistory: Array<{ id, preview, score, createdAt }>
  ```

**+page.server.ts:**
- Only loads billing status
- Does not load any history data

---

## Implementation Plan

### Phase 1: Database Schema Updates

#### 1.1 Update DetectionHistory Model

Update `prisma/schema.prisma` - modify the existing `DetectionHistory` model:

```prisma
model DetectionHistory {
  id         String   @id @default(cuid())
  userId     String
  inputText  String   @db.Text    // NEW: Store the analyzed text
  percentage Int
  createdAt  DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([userId, createdAt(sort: Desc)])  // NEW: For efficient history queries
}
```

#### 1.2 Create RewriteHistory Model

Add new model to `prisma/schema.prisma`:

```prisma
model RewriteHistory {
  id         String   @id @default(cuid())
  userId     String
  inputText  String   @db.Text    // Original text before rewriting
  outputText String   @db.Text    // Rewritten text
  wordCount  Int                   // Word count of input text
  mode       String   @default("standard")  // Rewrite mode used
  createdAt  DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([userId, createdAt(sort: Desc)])  // For efficient history queries
}
```

#### 1.3 Update User Model Relations

Add the new relation to the User model in `prisma/schema.prisma`:

```prisma
model User {
  // ... existing fields ...
  
  // Relations
  plan             Plan?              @relation(fields: [planId], references: [id])
  usages           Usage[]
  detectionHistory DetectionHistory[]
  rewriteHistory   RewriteHistory[]   // NEW
  subscription     Subscription?
}
```

#### 1.4 Create Migration

Run the following commands:
```bash
npx prisma migrate dev --name add_history_tables
```

---

### Phase 2: Service Layer Updates

#### 2.1 Update detector.service.ts

**File:** `src/lib/server/detector.service.ts`

**Modify the `logDetectionHistory` function (around line 151):**

Change from:
```typescript
async function logDetectionHistory(userId: string, percentage: number): Promise<void> {
  try {
    await prisma.detectionHistory.create({
      data: {
        userId,
        percentage
      }
    });
  } catch (error) {
    console.error('[DetectorService] Failed to log detection history:', error);
  }
}
```

To:
```typescript
async function logDetectionHistory(
  userId: string, 
  inputText: string, 
  percentage: number
): Promise<void> {
  try {
    await prisma.detectionHistory.create({
      data: {
        userId,
        inputText,
        percentage
      }
    });
  } catch (error) {
    console.error('[DetectorService] Failed to log detection history:', error);
  }
}
```

**Update the function call in `detectAI` (around line 288):**

Change from:
```typescript
logDetectionHistory(userId, percentage);
```

To:
```typescript
logDetectionHistory(userId, validatedText, percentage);
```

**IMPORTANT DECISION:** Currently history is only logged for PAID users. Decide if you want to:
- Keep it as paid-only (current behavior)
- Log for ALL authenticated users (recommended for better UX)

If changing to all users, modify lines 284-290 from:
```typescript
if (userId) {
  const userType = await getUserType(userId);
  if (userType === 'paid') {
    logDetectionHistory(userId, validatedText, percentage);
  }
}
```

To:
```typescript
if (userId) {
  logDetectionHistory(userId, validatedText, percentage);
}
```

#### 2.2 Update rewriter.service.ts

**File:** `src/lib/server/rewriter.service.ts`

**Add import for prisma at the top:**
```typescript
import { prisma } from '$lib/db/prisma';
```

**Add new function after the validation section (around line 141):**

```typescript
// ============================================================================
// History Logging
// ============================================================================

/**
 * Log rewrite result to history for authenticated users
 * Non-blocking - failures are logged but don't affect the response
 */
async function logRewriteHistory(
  userId: string,
  inputText: string,
  outputText: string,
  wordCount: number,
  mode: string
): Promise<void> {
  try {
    await prisma.rewriteHistory.create({
      data: {
        userId,
        inputText,
        outputText,
        wordCount,
        mode
      }
    });
  } catch (error) {
    console.error('[RewriterService] Failed to log rewrite history:', error);
  }
}
```

**Update the `rewriteText` function to log history after success.**

Add after the usage recording (around line 246), before the return statement:

```typescript
// Step 6: Log history for authenticated users
if (userId) {
  const mode = request.options?.mode ?? 'standard';
  // Non-blocking - don't await
  logRewriteHistory(userId, validatedText, rewrittenText, wordCount, mode);
}

// Step 7: Return rewritten text (update comment number)
```

---

### Phase 3: Dashboard Data Loading

#### 3.1 Update Dashboard Page Server

**File:** `src/routes/dashboard/+page.server.ts`

Replace the entire file with:

```typescript
import type { PageServerLoad } from './$types';
import { getBillingStatus } from '$lib/server/billing';
import { prisma } from '$lib/db/prisma';

// Number of history items to show on dashboard
const HISTORY_LIMIT = 10;

// Helper to create preview text (first 100 chars)
function createPreview(text: string, maxLength = 100): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

export const load: PageServerLoad = async ({ locals }) => {
  const userId = locals.user!.id;
  
  // Fetch all data in parallel for better performance
  const [billingStatus, rewriteHistory, detectionHistory] = await Promise.all([
    getBillingStatus(userId),
    
    // Fetch recent rewrites
    prisma.rewriteHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT,
      select: {
        id: true,
        inputText: true,
        outputText: true,
        wordCount: true,
        createdAt: true
      }
    }),
    
    // Fetch recent detections
    prisma.detectionHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT,
      select: {
        id: true,
        inputText: true,
        percentage: true,
        createdAt: true
      }
    })
  ]);
  
  return {
    billing: billingStatus,
    rewriteHistory: rewriteHistory.map(item => ({
      id: item.id,
      preview: createPreview(item.inputText),
      wordCount: item.wordCount,
      createdAt: item.createdAt.toISOString()
    })),
    detectionHistory: detectionHistory.map(item => ({
      id: item.id,
      preview: createPreview(item.inputText),
      score: item.percentage,
      createdAt: item.createdAt.toISOString()
    }))
  };
};
```

#### 3.2 Update Dashboard Page Types

**File:** `src/routes/dashboard/+page.svelte`

Update the script section to use server data instead of placeholders.

**Change lines 26-38 from:**
```typescript
// History placeholder data
let historyLoading = true;
let rewriteHistory: Array<{
  id: string;
  preview: string;
  wordCount: number;
  createdAt: string;
}> = [];
let detectionHistory: Array<{
  id: string;
  preview: string;
  score: number;
  createdAt: string;
}> = [];
```

**To:**
```typescript
// History data from server
let historyLoading = false;  // Data comes from server, no client-side loading needed
let rewriteHistory = data.rewriteHistory;
let detectionHistory = data.detectionHistory;
```

**Remove or update the history loading simulation in onMount (lines 59-62):**

Remove this code:
```typescript
// Simulate history loading (placeholder - no API exists yet)
setTimeout(() => {
  historyLoading = false;
}, 500);
```

---

### Phase 4: Optional Enhancements

#### 4.1 History Detail API (Optional)

If you want users to view full history items (not just preview), create an API endpoint.

**Create file:** `src/routes/api/history/[type]/[id]/+server.ts`

```typescript
import type { RequestHandler } from './$types';
import { requireVerifiedUser } from '$lib/server/auth-guard';
import { prisma } from '$lib/db/prisma';

export const GET: RequestHandler = async ({ params, locals }) => {
  // Require authentication
  const authError = requireVerifiedUser(locals);
  if (authError) return authError;

  const { type, id } = params;
  const userId = locals.user!.id;

  if (type === 'rewrite') {
    const item = await prisma.rewriteHistory.findFirst({
      where: { id, userId }  // Ensure user owns this record
    });
    
    if (!item) {
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    }
    
    return new Response(JSON.stringify({
      id: item.id,
      inputText: item.inputText,
      outputText: item.outputText,
      wordCount: item.wordCount,
      mode: item.mode,
      createdAt: item.createdAt.toISOString()
    }));
  }

  if (type === 'detection') {
    const item = await prisma.detectionHistory.findFirst({
      where: { id, userId }
    });
    
    if (!item) {
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    }
    
    return new Response(JSON.stringify({
      id: item.id,
      inputText: item.inputText,
      percentage: item.percentage,
      createdAt: item.createdAt.toISOString()
    }));
  }

  return new Response(JSON.stringify({ error: 'Invalid type' }), { status: 400 });
};
```

#### 4.2 History Deletion (Optional)

Allow users to delete their history items.

**Create file:** `src/routes/api/history/[type]/[id]/+server.ts` (add DELETE handler)

```typescript
export const DELETE: RequestHandler = async ({ params, locals }) => {
  const authError = requireVerifiedUser(locals);
  if (authError) return authError;

  const { type, id } = params;
  const userId = locals.user!.id;

  try {
    if (type === 'rewrite') {
      await prisma.rewriteHistory.deleteMany({
        where: { id, userId }
      });
    } else if (type === 'detection') {
      await prisma.detectionHistory.deleteMany({
        where: { id, userId }
      });
    } else {
      return new Response(JSON.stringify({ error: 'Invalid type' }), { status: 400 });
    }
    
    return new Response(JSON.stringify({ success: true }));
  } catch {
    return new Response(JSON.stringify({ error: 'Failed to delete' }), { status: 500 });
  }
};
```

#### 4.3 History Pagination (Optional)

For users with many history items, add pagination support.

**Update dashboard page server to accept query params:**
```typescript
export const load: PageServerLoad = async ({ locals, url }) => {
  const page = Number(url.searchParams.get('page')) || 1;
  const limit = 10;
  const skip = (page - 1) * limit;
  
  // Add skip/take to queries
  // Add total counts for pagination UI
};
```

---

## Implementation Checklist

- [ ] **Phase 1: Database**
  - [ ] Update `DetectionHistory` model (add `inputText`)
  - [ ] Create `RewriteHistory` model
  - [ ] Update `User` model relations
  - [ ] Run `npx prisma migrate dev --name add_history_tables`
  - [ ] Run `npx prisma generate`

- [ ] **Phase 2: Services**
  - [ ] Update `detector.service.ts` - modify `logDetectionHistory` to accept inputText
  - [ ] Update `detector.service.ts` - pass inputText when calling logDetectionHistory
  - [ ] Update `rewriter.service.ts` - add prisma import
  - [ ] Update `rewriter.service.ts` - add `logRewriteHistory` function
  - [ ] Update `rewriter.service.ts` - call logRewriteHistory after successful rewrite

- [ ] **Phase 3: Dashboard**
  - [ ] Update `+page.server.ts` - load history from database
  - [ ] Update `+page.svelte` - use server data instead of placeholders
  - [ ] Test history display in dashboard

- [ ] **Phase 4: Optional**
  - [ ] History detail API endpoint
  - [ ] History deletion endpoint
  - [ ] Pagination support

---

## Security Considerations

1. **User Isolation:** Always filter history queries by `userId` to ensure users can only see their own history
2. **Text Storage:** Input/output text may contain sensitive content - ensure proper database security
3. **Data Retention:** Consider implementing automatic cleanup of old history (e.g., > 90 days)
4. **Rate Limiting:** History queries are read-only but consider rate limiting if exposed via API

---

## Database Storage Considerations

1. **Text Column Type:** Using `@db.Text` for PostgreSQL allows storing large text content (up to 1GB)
2. **Index Strategy:** Indexes on `[userId, createdAt(sort: Desc)]` optimize the common dashboard query pattern
3. **Cascade Delete:** `onDelete: Cascade` ensures history is cleaned up when user is deleted

---

## Testing

1. **Unit Tests:**
   - Test history logging functions don't throw on failure
   - Test preview text truncation

2. **Integration Tests:**
   - Create rewrite -> verify history record created
   - Create detection -> verify history record created
   - Load dashboard -> verify history displays correctly

3. **Manual Tests:**
   - Use rewriter -> check dashboard shows new entry
   - Use detector -> check dashboard shows new entry
   - Verify preview text shows correctly
   - Verify dates format correctly
