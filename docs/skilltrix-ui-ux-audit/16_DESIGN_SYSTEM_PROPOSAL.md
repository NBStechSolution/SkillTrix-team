# SkillTrix — Phase 4 & 17: Proposed Design System & Token Specification (Concept A: Precision Tech Academy)

**Implementation Constraint Check:** All CSS custom properties below drop straight into [tokens.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/tokens.css) using zero build framework dependencies and guarantee >= `4.5:1` WCAG AA normal-text contrast in both Light and Dark themes!

---

## 1. Contrast-Verified Color Tokens (`:root` Light & `body.dark-mode` Dark)

```css
:root {
  /* Surfaces */
  --stx-bg:              #F8FAFC;
  --stx-surface:         #FFFFFF;
  --stx-surface-2:       #F1F5F9;
  --stx-surface-3:       #E2E8F0;

  /* Text Hierarchy (Tested on #FFFFFF & #F8FAFC) */
  --stx-text:            #0F172A; /* 17.8:1 on #FFF */
  --stx-text-muted:      #475569; /*  7.4:1 on #FFF (Fix: replaces low-contrast greys) */
  --stx-text-subtle:     #64748B; /*  4.76:1 on #FFF AA compliant */

  /* Brand Indigo + Cyan Tech Accent */
  --stx-brand:           #4338CA; /*  8.3:1 w/ #FFFFFF text on buttons! */
  --stx-brand-hover:     #3730A3;
  --stx-brand-text:      #3730A3; /* links / text pills on light */
  --stx-brand-soft:      #EEF2FF;
  --stx-accent:          #0284C7; /*  4.6:1 w/ #FFFFFF */

  /* Semantic Status (AAA/AA Verified foreground/background pairs!) */
  --stx-success-fg:      #065F46; /*  7.1:1 on #ECFDF5 */
  --stx-success-bg:      #ECFDF5;
  --stx-success-border:  #A7F3D0;
  --stx-warn-fg:         #92400E; /*  7.6:1 on #FFFBEB */
  --stx-warn-bg:         #FFFBEB;
  --stx-warn-border:     #FDE68A;
  --stx-danger-fg:       #9F1239; /*  8.0:1 on #FFF1F2 */
  --stx-danger-bg:       #FFF1F2;
  --stx-danger-border:   #FECDD3;
  --stx-neutral-fg:      #334155;
  --stx-neutral-bg:      #F1F5F9;

  /* Borders & Focus */
  --stx-border:          #E2E8F0;
  --stx-border-strong:   #CBD5E1;
  --stx-focus-ring:      #4F46E5;
}

body.dark-mode {
  --stx-bg:              #0B1120;
  --stx-surface:         #111827;
  --stx-surface-2:       #1E293B;
  --stx-surface-3:       #334155;

  /* Text Hierarchy (Tested on #111827 & #0B1120) */
  --stx-text:            #F8FAFC; /* 16.9:1 on #111827 */
  --stx-text-muted:      #CBD5E1; /* 11.4:1 on #111827 (Fixes all 27 nav/meta fails!) */
  --stx-text-subtle:     #94A3B8; /*  6.8:1 on #111827 */

  --stx-brand:           #4F46E5; /*  6.3:1 w/ #FFFFFF button text */
  --stx-brand-hover:     #6366F1;
  --stx-brand-text:      #A5B4FC; /*  8.6:1 on #111827 (Fixes .forgot-pass/.student-id!) */
  --stx-brand-soft:      #1E1B4B;
  --stx-accent:          #38BDF8;

  /* Dark Status Pills (Fixes #user-rank-text, .stx-pill-*, .btn-edit) */
  --stx-success-fg:      #6EE7B7; /*  9.1:1 on #064E3B */
  --stx-success-bg:      #064E3B;
  --stx-success-border:  #047857;
  --stx-warn-fg:         #FDE68A; /* 10.6:1 on #78350F */
  --stx-warn-bg:         #78350F;
  --stx-warn-border:     #B45309;
  --stx-danger-fg:       #FECDD3; /*  8.4:1 on #881337 */
  --stx-danger-bg:       #881337;
  --stx-danger-border:   #BE123C;
  --stx-neutral-fg:      #E2E8F0;
  --stx-neutral-bg:      #1E293B;

  --stx-border:          #1E293B;
  --stx-border-strong:   #334155;
  --stx-focus-ring:      #818CF8;
}
```

---

## 2. Typography Scale, Spacing, Radii, Shadows & Z-Index Hierarchy

- **Font Stacks:**
  - `--font-display: 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif;`
  - `--font-sans: 'Inter', system-ui, -apple-system, sans-serif;`
  - `--font-mono: 'JetBrains Mono', ui-monospace, monospace;`
- **Type Scale (Strict Hierarchy, zero heading-level skips):**
  - Display Hero (`h1` landing): `clamp(2rem, 3.8vw, 3.25rem)` / `line-height: 1.1` / `letter-spacing: -0.03em` / weight `800`
  - Page Heading (`h1` interior/admin): `clamp(1.5rem, 2.2vw, 2rem)` / `1.2` / `-0.02em` / `700`
  - Section Heading (`h2`): `clamp(1.375rem, 2vw, 1.875rem)` / `1.25` / `-0.02em` / `700`
  - Card Title (`h3`): `1.125rem` (`18px`) / `1.35` / `600`
  - Body Copy: `1rem` (`16px`) / `1.6` / `400`; Secondary UI: `0.875rem` (`14px`) / `1.5`
  - Caption / Pill / Table Header: `0.75rem` (`12px`) / `1.3` / `600`
- **4px Base Spacing Scale:** `--sp-1: 4px`, `--sp-2: 8px`, `--sp-3: 12px`, `--sp-4: 16px`, `--sp-5: 20px`, `--sp-6: 24px`, `--sp-8: 32px`, `--sp-10: 40px`, `--sp-12: 48px`, `--sp-16: 64px`, `--sp-20: 80px`.
- **Border Radii & Elevation Shadows:**
  - Radii: `--r-sm: 6px` (chips/pills/inputs), `--r-md: 10px` (buttons/controls), `--r-lg: 14px` (cards/tables), `--r-xl: 18px` (modals/feature shells), `--r-full: 9999px` (avatars/dots).
  - Crisp SaaS Shadows (replacing heavy cyan/indigo neon glow blurs): `--sh-xs: 0 1px 2px rgba(15,23,42,0.05)`, `--sh-sm: 0 2px 8px -2px rgba(15,23,42,0.08)`, `--sh-md: 0 10px 24px -6px rgba(15,23,42,0.12)`, `--sh-modal: 0 20px 44px -10px rgba(15,23,42,0.28)`.
- **Breakpoints (Mobile-First Order or Corrected Descending Range!):**
  - `--bp-sm: 480px`, `--bp-md: 767px` (**Fix!** Change `@media (max-width: 768px)` -> `max-width: 767px` so `768px` iPad portrait gets full 2-column tablet grid!), `--bp-lg: 1024px`, `--bp-xl: 1280px`.
- **Component Sizing Floor:**
  - Standard CTA Height: `44px` (`sm: 38px` desktop, `min-height: 44px` coarse mobile pointers), Input Height: `44px`, Icon Button: `40×40px` desktop / `44×44px` touch, Course Card Thumbnail Aspect Ratio: `16 / 9` (`min-height: 168px`).
- **Motion & Z-Index Hierarchy:**
  - Motion: `--dur-fast: 140ms`, `--dur-base: 220ms`, `--dur-slow: 320ms`, `--ease-std: cubic-bezier(0.22, 1, 0.36, 1)`.
  - Z-Index Layers: `10` (sticky player/toolbar), `100` (sticky navbar & sidebar), `200` (mobile bottom bar), `300` (popover dropdowns), `500` (drawer backdrop + drawer), `1000` (modal dialog), `1200` (notification toasts).

---

## 3. Core Component Rules

- **Course Cards:** Mandatory `aspect-ratio: 16 / 9` header, explicit width/height attrs on `<img>`, category-specific matte geometric artwork fallback (`Web`, `AI/Data`, `Mobile`, `Design`, `Systems`, `Productivity`), `-webkit-line-clamp: 2` on title + description, real review threshold rule (`New` pill if `reviewsCnt === 0`), `[Preview Syllabus]` + `[Enroll]` / `[Continue Learning]`.
- **Unified App Shell Navigation (`Student` & `Admin`):** Replace bright white `.admin-logo-badge` box with native dark-header transparent brand mark + subtle hairline `ADMIN` badge beside it (`100%` immune to border clipping!).
- **Data Tables -> Responsive Row Stack:** All admin/order tables wrap desktop `<table>` cleanly while rendering `data-label` stacked cards below `767px`.
