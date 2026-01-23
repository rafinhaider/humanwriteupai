# AI Writing Platform (Rewriter + Detector)

**Role assumption:** Senior full-stack engineer

**Goal:** Build a production-ready, SEO-first SaaS using **SvelteKit**, with strict server-side isolation of third-party AI APIs.

---

## 1. High-Level Architecture

```
Browser (SSR/SSG)
   ↓
SvelteKit Frontend (UI + SEO)
   ↓
SvelteKit Server Routes / Actions
   ↓
Internal Services (Usage, Auth, Billing)
   ↓
Third-Party AI APIs (Rewriter / Detector)
```

**Key Principle:**

* Client never sees API keys
* Client never talks to AI vendors directly
* Backend enforces limits *before* any AI call

---

## 2. Project Folder Structure

```
.
├─ src/
│  ├─ routes/
│  │  ├─ +layout.svelte
│  │  ├─ +layout.server.ts
│  │  ├─ +error.svelte
│  │  ├─ +page.svelte               # Homepage (/)
│  │  ├─ ai-rewriter/
│  │  │  ├─ +page.svelte
│  │  │  └─ +page.server.ts
│  │  ├─ ai-detector/
│  │  │  ├─ +page.svelte
│  │  │  └─ +page.server.ts
│  │  ├─ pricing/+page.svelte
│  │  ├─ faq/+page.svelte
│  │  ├─ blog/
│  │  │  ├─ +page.svelte
│  │  │  └─ [slug]/+page.svelte
│  │  ├─ dashboard/
│  │  │  ├─ +layout.server.ts
│  │  │  └─ +page.svelte
│  │  ├─ account/+page.svelte
│  │  ├─ billing/+page.svelte
│  │  ├─ api/
│  │  │  ├─ rewrite/+server.ts
│  │  │  ├─ detect/+server.ts
│  │  │  ├─ auth/
│  │  │  ├─ stripe/webhook/+server.ts
│  │  │  └─ usage/+server.ts
│  ├─ lib/
│  │  ├─ components/
│  │  │  ├─ TextArea.svelte
│  │  │  ├─ WordCounter.svelte
│  │  │  ├─ UsageMeter.svelte
│  │  │  ├─ DetectorGauge.svelte
│  │  │  ├─ LoadingState.svelte
│  │  │  └─ ErrorState.svelte
│  │  ├─ server/
│  │  │  ├─ auth.ts
│  │  │  ├─ usage.ts
│  │  │  ├─ rateLimit.ts
│  │  │  ├─ rewriter.service.ts
│  │  │  ├─ detector.service.ts
│  │  │  └─ billing.ts
│  │  ├─ seo/
│  │  │  ├─ meta.ts
│  │  │  ├─ schema.ts
│  │  │  └─ sitemap.ts
│  │  └─ db/
│  │     ├─ prisma.ts
│  │     └─ schema.prisma
│  ├─ hooks.server.ts
│  └─ app.d.ts
├─ static/
│  ├─ robots.txt
│  └─ og-images/
├─ prisma/
│  └─ schema.prisma
├─ .env
├─ .env.example
└─ package.json
```

---

## 3. Frontend Responsibilities

### 3.1 SEO-First Pages (Indexable)

* `/`
* `/ai-rewriter`
* `/ai-detector`
* `/pricing`
* `/faq`
* `/blog`

**SEO Features:**

* SSR / SSG
* Canonical URLs
* Open Graph + Twitter cards
* Schema markup:

  * `SoftwareApplication`
  * `FAQPage`
  * `BreadcrumbList`

### 3.2 No-Index Pages

```
/dashboard
/account
/billing
```

* `robots` meta = `noindex, nofollow`

---

## 4. Core UI Components

### Shared

* TextArea with live word counter
* Disabled submit when limits exceeded
* Loading & error states
* Usage meter (daily / monthly)

### AI Text Rewriter

* Input textarea
* Word count validation
* Submit → `/api/rewrite`
* Side-by-side comparison
* Copy & download buttons

### AI Detector

* Input textarea
* Submit → `/api/detect`
* Display:

  * Percentage score
  * Graphical meter
  * Explanation text

**Mandatory Disclaimer (Always Visible):**

> AI detection tools are experimental and inconsistent. Results are informational only.

---

## 5. Backend Responsibilities (Server-Side)

### 5.1 Security

* API keys stored in env vars only
* Rate limiting per IP / user
* Abuse & spam protection

### 5.2 Authentication

* Email + password
* Google OAuth
* Session-based auth
* Plan & role enforcement

---

## 6. Usage Tracking & Limits

### Identification

* Guest: IP + browser fingerprint
* User: authenticated user ID

### Hard Limits

| Plan  | Limit              |
| ----- | ------------------ |
| Guest | 300 words / day    |
| Free  | 500 words / day    |
| Paid  | Monthly plan-based |

**Rule:**

* Block request *before* AI API call

---

## 7. AI Services (Server Only)

### 7.1 Text Rewriter Service

Flow:

1. Validate text
2. Count words
3. Check usage limits
4. Call third-party rewrite API
5. Return rewritten text only
6. Log usage

### 7.2 AI Detector Service

Flow:

1. Validate text
2. Count words
3. Check usage limits
4. Call detection API
5. Normalize response:

   * `percentage (0–100)`
   * `confidence explanation`
6. Log history (paid users only)

**Never:**

* Return raw vendor response
* Return pass/fail labels
* Promise accuracy

---

## 8. Database Schema (Prisma)

### Users

```
User
- id
- email
- passwordHash
- role
- planId
- createdAt
```

### Plans

```
Plan
- id
- name
- monthlyWordLimit
- price
```

### Usage

```
Usage
- id
- userId (nullable)
- fingerprint
- date
- wordsUsed
```

### Detection History

```
DetectionHistory
- id
- userId
- percentage
- createdAt
```

### Subscriptions

```
Subscription
- id
- userId
- provider (Stripe | PayPal)
- status
- periodEnd
```

---

## 9. Billing & Payments

* Stripe + PayPal
* Subscriptions only (no lifetime)
* Webhooks for:

  * Payment success
  * Renewal
  * Cancellation
* Monthly usage reset via webhook / cron

---

## 10. SEO Infrastructure

* Dynamic XML sitemap
* `robots.txt`
* Canonical enforcement
* 301 redirects
* Custom 404 page

---

## 11. Non-Goals (Explicitly Excluded)

* ❌ Public API access
* ❌ Affiliate system
* ❌ Unlimited plans
* ❌ Detector bypass claims
* ❌ Accuracy guarantees

---

## 12. MVP Quality Bar

* Clean frontend/backend separation
* Server-only AI logic
* Defensive usage enforcement
* SEO-ready from day one
* Easy to extend into enterprise tiers

---

**Result:** A secure, compliant, SEO-optimized AI writing SaaS ready for production launch.
