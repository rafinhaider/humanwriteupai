# UI Visual Redesign Instructions

**Reference**: Natural Write website design (screenshots provided)  
**Scope**: Visual/aesthetic changes only - NO functionality changes  
**Constraint**: Must follow all existing global rules in `.cursorrules.md`

---

## Design Philosophy

Transform the current "liquid glass" Apple-inspired aesthetic into a **clean, fresh, nature-inspired design** with soft green gradients and crisp white cards. The goal is a friendly, approachable look that feels modern yet warm.

---

## 1. Color System Changes

### Primary Colors
Replace the current blue-based accent with a fresh green palette:

```css
/* NEW Color Tokens */
--color-accent: #22c55e;           /* Primary green (was #0071e3) */
--color-accent-hover: #16a34a;     /* Darker green for hover */
--color-accent-light: rgba(34, 197, 94, 0.1);  /* Light green tint */

/* Secondary accent for variety */
--color-secondary: #10b981;        /* Teal-green for secondary elements */
```

### Background Gradients
Replace the current subtle blue-tinted background with warm green gradients:

```css
/* NEW Background */
--gradient-hero: linear-gradient(180deg, #dcfce7 0%, #f0fdf4 50%, #fafafa 100%);
--color-bg-primary: #f0fdf4;       /* Very light mint */
--color-bg-secondary: #ffffff;
--color-bg-tertiary: #f5f5f5;
```

### Glass Effects (Simplified)
Remove the heavy blur effects. Use simple solid backgrounds with subtle borders:

```css
/* Simplified card styles - NO backdrop-filter */
--card-bg: #ffffff;
--card-border: rgba(34, 197, 94, 0.15);
--card-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
--card-shadow-hover: 0 8px 30px rgba(0, 0, 0, 0.1);
```

---

## 2. Navigation Redesign

### Structure
Match the Natural Write header layout:
- **Left**: Logo with icon + brand name
- **Center**: Nav links (AI Humanizer, AI Detector, Paraphraser, Blog, Pricing)
- **Right**: Balance display, "Get more words" CTA, history icon, profile avatar

### Visual Style
```css
.nav {
  background: rgba(255, 255, 255, 0.95);
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  backdrop-filter: none; /* Remove blur */
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

/* Add logo icon before brand name */
.nav-brand::before {
  content: '';
  width: 24px;
  height: 24px;
  background: /* document/writing icon */;
}
```

### Balance Display (New Element)
Add a balance/word count display for logged-in users:
```html
<span class="balance-display">Balance: {wordBalance}</span>
```

### CTA Button
Green filled button with rounded corners:
```css
.nav-cta {
  background: var(--color-accent);
  color: white;
  padding: 8px 16px;
  border-radius: 9999px;
  font-weight: 500;
}
```

---

## 3. Homepage Hero Section

### Layout Changes
- Remove the floating gradient animations
- Use a simple gradient background
- Keep the headline centered but make it more impactful

### Copy Changes (Optional)
Current: "Make AI text sound human."
Inspiration: "Humanize AI Text & Outsmart AI Detectors"

### Visual Style
```css
.hero {
  background: linear-gradient(180deg, #dcfce7 0%, #bbf7d0 30%, #f0fdf4 100%);
  padding: 80px 0 40px;
}

.hero-headline {
  font-size: 3rem;
  font-weight: 700;
  color: #1a1a1a;
  text-align: center;
}
```

---

## 4. Main Text Input Card

### Layout
Match the Natural Write workspace card:
- White card with subtle shadow
- Header with "Your Text" label + style selector dropdown on right
- Large textarea area
- "Paste Text" button centered when empty
- Footer with word count (left) and action buttons (right)

### Header Row
```html
<div class="input-header">
  <h2 class="input-title">Your Text</h2>
  <div class="style-selector">
    <span class="sparkle-icon">✨</span>
    <span>Default</span>
    <span class="chevron-down">▼</span>
  </div>
</div>
```

### Paste Button (Empty State)
Centered in textarea area with green outline style:
```css
.btn-paste {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  background: transparent;
  border: 1px solid var(--color-accent);
  color: var(--color-accent);
  border-radius: 9999px;
  font-weight: 500;
}

.btn-paste:hover {
  background: var(--color-accent-light);
}
```

### Action Buttons
Two buttons at bottom right:
1. **Check for AI** - Outline style (green border, green text, transparent bg)
2. **Humanize** - Filled style (green bg, white text, sparkle icon)

```css
.btn-check-ai {
  background: transparent;
  border: 1px solid var(--color-accent);
  color: var(--color-accent);
  padding: 12px 24px;
  border-radius: 9999px;
}

.btn-humanize {
  background: var(--color-accent);
  color: white;
  padding: 12px 24px;
  border-radius: 9999px;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Add sparkle icon to Humanize button */
.btn-humanize::before {
  content: '✨';
}
```

### Card Container
```css
.text-input-container {
  background: white;
  border-radius: 24px;
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.08);
  border: 1px solid rgba(0, 0, 0, 0.05);
  padding: 32px;
}
```

---

## 5. Pricing Page

### Monthly/Annual Toggle
Add a toggle switch with "SAVE 50%" badge:
```html
<div class="billing-toggle">
  <button class="toggle-option" data-period="monthly">Monthly</button>
  <button class="toggle-option active" data-period="annual">
    Annual
    <span class="save-badge">SAVE 50%</span>
  </button>
</div>
```

```css
.billing-toggle {
  display: flex;
  background: #f3f4f6;
  border-radius: 9999px;
  padding: 4px;
}

.toggle-option {
  padding: 8px 20px;
  border-radius: 9999px;
  border: none;
  background: transparent;
  cursor: pointer;
}

.toggle-option.active {
  background: var(--color-accent);
  color: white;
}

.save-badge {
  background: #fef08a;
  color: #854d0e;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: 8px;
}
```

### Pricing Cards
4 cards in a row (Basic, Pro, Ultra, Unlimited):
- White background
- Subtle border
- Strikethrough original price
- Large current price
- Green "Subscribe" button (or "Current Plan" state)
- Feature list with green checkmarks

```css
.pricing-card {
  background: white;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 16px;
  padding: 32px;
}

.pricing-card.popular {
  border-color: var(--color-accent);
  box-shadow: 0 4px 20px rgba(34, 197, 94, 0.15);
}

.price-original {
  text-decoration: line-through;
  color: #9ca3af;
}

.price-current {
  font-size: 2.5rem;
  font-weight: 700;
}

.feature-list li::before {
  content: '✓';
  color: var(--color-accent);
  margin-right: 8px;
}
```

### "Most Popular" Badge
```css
.popular-badge {
  background: #f3f4f6;
  color: #374151;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  padding: 4px 12px;
  border-radius: 4px;
}
```

---

## 6. FAQ Page

### Accordion Style
Clean, simple accordion with expand/collapse:
```css
.faq-item {
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  padding: 20px 0;
}

.faq-question {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  font-weight: 500;
  font-size: 1rem;
}

.faq-answer {
  padding-top: 12px;
  color: #6b7280;
  line-height: 1.6;
}

.faq-icon {
  transition: transform 0.2s;
}

.faq-item.open .faq-icon {
  transform: rotate(180deg);
}
```

---

## 7. Blog Page

### Grid Layout
3-column grid of blog post cards:
```css
.blog-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
}

@media (max-width: 1024px) {
  .blog-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .blog-grid {
    grid-template-columns: 1fr;
  }
}
```

### Blog Card
```css
.blog-card {
  background: white;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  transition: transform 0.2s, box-shadow 0.2s;
}

.blog-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.1);
}

.blog-card-image {
  aspect-ratio: 16/10;
  object-fit: cover;
}

.blog-card-content {
  padding: 20px;
}

.blog-card-title {
  font-size: 1rem;
  font-weight: 600;
  margin-bottom: 12px;
  line-height: 1.4;
}

.blog-card-link {
  color: var(--color-accent);
  font-weight: 500;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  gap: 4px;
}

.blog-card-link::after {
  content: '→';
}
```

---

## 8. Button System

### Primary Button (Green Filled)
```css
.btn-primary {
  background: var(--color-accent);
  color: white;
  padding: 12px 24px;
  border-radius: 9999px;
  font-weight: 500;
  border: none;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-primary:hover {
  background: var(--color-accent-hover);
}
```

### Secondary Button (Green Outline)
```css
.btn-secondary {
  background: transparent;
  color: var(--color-accent);
  padding: 12px 24px;
  border-radius: 9999px;
  font-weight: 500;
  border: 1px solid var(--color-accent);
  cursor: pointer;
  transition: background 0.2s;
}

.btn-secondary:hover {
  background: var(--color-accent-light);
}
```

### Ghost Button
```css
.btn-ghost {
  background: transparent;
  color: var(--color-accent);
  padding: 12px 24px;
  border: none;
  cursor: pointer;
}

.btn-ghost:hover {
  text-decoration: underline;
}
```

---

## 9. Typography

Keep the existing font stack but adjust weights:
```css
/* Headings - slightly bolder */
h1 { font-weight: 700; }
h2 { font-weight: 600; }
h3 { font-weight: 600; }

/* Body text */
p { color: #6b7280; }

/* Links */
a { color: var(--color-accent); }
```

---

## 10. Footer

Simple, clean footer matching the current structure but with green accent:
```css
.footer {
  background: white;
  border-top: 1px solid rgba(0, 0, 0, 0.05);
}

.footer a:hover {
  color: var(--color-accent);
}
```

---

## 11. Remove/Simplify

1. **Remove** all `backdrop-filter` and `-webkit-backdrop-filter` properties
2. **Remove** complex gradient overlays and floating animations
3. **Remove** colored glass card variants (blue, purple, orange) - use plain white
4. **Simplify** shadows to be more subtle
5. **Remove** the animated hero background blob

---

## 12. Files to Modify

1. `src/app.css` - Global styles, CSS variables
2. `src/routes/+layout.svelte` - Navigation, footer
3. `src/routes/+page.svelte` - Homepage
4. `src/routes/pricing/+page.svelte` - Pricing page
5. `src/routes/faq/+page.svelte` - FAQ page
6. `src/routes/blog/+page.svelte` - Blog listing
7. `src/routes/ai-rewriter/+page.svelte` - Rewriter workspace
8. `src/routes/ai-detector/+page.svelte` - Detector workspace

---

## 13. Implementation Order

1. **Phase 1**: Update CSS variables in `app.css` (colors, remove glass effects)
2. **Phase 2**: Update navigation in `+layout.svelte`
3. **Phase 3**: Update homepage hero and text input card
4. **Phase 4**: Update pricing page with toggle and cards
5. **Phase 5**: Update FAQ accordion styling
6. **Phase 6**: Update blog grid
7. **Phase 7**: Update workspace pages (rewriter/detector)
8. **Phase 8**: Final polish and responsive adjustments

---

## 14. Mobile Responsive Design

The design MUST remain fully mobile-friendly. Preserve and enhance the existing responsive breakpoints.

### Breakpoints
```css
/* Tablet */
@media (max-width: 1024px) { }

/* Mobile */
@media (max-width: 768px) { }

/* Small Mobile */
@media (max-width: 480px) { }
```

### Navigation (Mobile)
```css
@media (max-width: 768px) {
  /* Hide desktop nav links */
  .nav-links {
    display: none;
  }
  
  /* Compact nav actions */
  .nav-actions {
    gap: 8px;
  }
  
  /* Smaller buttons */
  .nav-actions .btn {
    padding: 8px 12px;
    font-size: 12px;
  }
  
  /* Balance display - hide or abbreviate */
  .balance-display {
    display: none; /* or show abbreviated version */
  }
}

@media (max-width: 480px) {
  .nav-brand {
    font-size: 14px;
    max-width: 120px;
  }
  
  /* Consider adding hamburger menu for nav links */
}
```

### Hero Section (Mobile)
```css
@media (max-width: 768px) {
  .hero {
    padding: 48px 0 32px;
  }
  
  .hero-headline {
    font-size: 2rem;
  }
  
  .hero-subtext {
    font-size: 1rem;
  }
  
  .hero-ctas {
    flex-direction: column;
    width: 100%;
    max-width: 300px;
    margin: 0 auto;
  }
  
  .hero-ctas .btn {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 480px) {
  .hero-headline {
    font-size: 1.75rem;
  }
}
```

### Text Input Card (Mobile)
```css
@media (max-width: 768px) {
  .text-input-container {
    padding: 16px;
    border-radius: 16px;
  }
  
  .input-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
  
  .input-footer {
    flex-direction: column;
    gap: 12px;
  }
  
  .action-buttons {
    width: 100%;
    flex-direction: column;
  }
  
  .btn-check-ai,
  .btn-humanize {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 480px) {
  .text-input-container {
    padding: 12px;
    margin: 0 -4px; /* Allow card to touch screen edges slightly */
  }
  
  .paste-area {
    min-height: 120px;
  }
}
```

### Pricing Cards (Mobile)
```css
@media (max-width: 1024px) {
  .pricing-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .pricing-grid {
    grid-template-columns: 1fr;
    max-width: 400px;
    margin: 0 auto;
  }
  
  .pricing-card {
    padding: 24px;
  }
  
  .billing-toggle {
    flex-direction: column;
    width: 100%;
    max-width: 280px;
  }
}
```

### FAQ (Mobile)
```css
@media (max-width: 768px) {
  .faq-question {
    font-size: 0.9375rem;
    padding-right: 32px; /* Space for icon */
  }
  
  .faq-answer {
    font-size: 0.875rem;
  }
}
```

### Blog Grid (Mobile)
```css
@media (max-width: 1024px) {
  .blog-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
}

@media (max-width: 640px) {
  .blog-grid {
    grid-template-columns: 1fr;
  }
  
  .blog-card-content {
    padding: 16px;
  }
}
```

### Result View / Side-by-Side Panels (Mobile)
```css
@media (max-width: 1024px) {
  .result-view {
    grid-template-columns: 1fr; /* Stack vertically */
    gap: 24px;
  }
  
  .panel {
    min-height: auto;
  }
}
```

### Touch Targets
Ensure all interactive elements have minimum 44x44px touch targets on mobile:
```css
@media (max-width: 768px) {
  .btn,
  button,
  a.nav-link,
  .faq-question {
    min-height: 44px;
  }
}
```

### Prevent Horizontal Overflow
```css
/* Already in current CSS - PRESERVE */
html, body {
  overflow-x: hidden;
  max-width: 100vw;
}

* {
  word-wrap: break-word;
  overflow-wrap: break-word;
}

img, video, iframe {
  max-width: 100%;
  height: auto;
}
```

### Mobile-Specific Simplifications
1. **Shadows**: Reduce shadow intensity on mobile (less blur, lower opacity)
2. **Padding**: Use tighter padding (16px instead of 32px)
3. **Font sizes**: Scale down proportionally
4. **Animations**: Keep subtle or remove on `prefers-reduced-motion`

---

## Important Notes

- **DO NOT** change any functionality, API calls, or business logic
- **DO NOT** modify server-side files (`+page.server.ts`, `+server.ts`)
- **DO NOT** change form actions, validation, or data handling
- **PRESERVE** all existing accessibility features (ARIA, keyboard navigation)
- **PRESERVE** all SEO elements (meta tags, schema markup)
- **PRESERVE** all loading/error states (just restyle them)
- **PRESERVE** existing responsive breakpoints and mobile styles
- **TEST** responsive layouts at 1024px, 768px, 480px, and 375px (iPhone SE)
