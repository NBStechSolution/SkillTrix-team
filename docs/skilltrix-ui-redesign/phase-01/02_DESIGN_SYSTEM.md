# SkillTrix — UI/UX Redesign Phase 1: Concept A Design System Documentation

**Design Direction:** Concept A — **Precision Tech Academy**  
**Architecture:** Layered Native CSS (`design-tokens.css` → `tokens.css` → `base.css` → `components.css` → `utilities.css` → `motion.css`) imported shallowly by [main.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/main.css), paired with theme-aware overrides in [darkmode.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/darkmode.css) and shared Admin styles in [admin-styles.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-styles.css).

> **Architectural Engineering Note:** Initial browser verification caught two critical cascade issues: (1) nested CSS `@import` inside `tokens.css` caused `axe-core` to resolve `./design-tokens.css` relative to `/frontend/public/`, and (2) defining `--bg-color: var(--stx-bg)` only inside `:root` inherited resolved Light colors down to `body.dark-mode`. Both were solved cleanly by flattening `@import "./design-tokens.css"` into line 1 of `main.css` and declaring aliases under `:root, html.dark-mode, body.dark-mode` in [tokens.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/tokens.css).

---

## 1. Semantic Color Token Specification ([design-tokens.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/design-tokens.css))

### Light Theme (`:root`)
| Token | Hex / Value | Usage & Contrast Role |
|---|---|---|
| `--stx-bg` / `--stx-surface` | `#F8FAFC` / `#FFFFFF` | Page canvas and card surfaces |
| `--stx-surface-elevated` | `#F1F5F9` | Subtle table header, row hover, neutral badges |
| `--stx-heading` / `--stx-body` / `--stx-muted` | `#0F172A` / `#334155` / `#475569` | Headings, prose, and muted copy (`#475569` ≥ `7.1:1` on white) |
| `--stx-border` / `--stx-border-strong` | `#E2E8F0` / `#CBD5E1` | Dividers, inputs, interactive boundaries |
| `--stx-primary` / `--stx-primary-hover` | `#4338CA` / `#3730A3` | Primary buttons & CTAs (`8.25:1` / `10.1:1` with `#FFFFFF`) |
| `--stx-primary-ink` / `--stx-primary-soft` | `#3730A3` / `#EEF2FF` | Text links & brand pills |
| `--stx-accent` / `--stx-accent-ink` | `#0891B2` / `#0E7490` | Technical accents & timer displays (`5.36:1` on white) |
| `--stx-success` / `--stx-success-ink` / `--stx-success-soft` | `#047857` / `#065F46` / `#ECFDF5` | Passed/Enrolled solid fills (`5.48:1`) and badges (`7.1:1`) |
| `--stx-warning` / `--stx-warning-ink` / `--stx-warning-soft` | `#B45309` / `#92400E` / `#FFFBEB` | Pending/Curriculum-Pending badges (`7.6:1`) |
| `--stx-danger` / `--stx-danger-ink` / `--stx-danger-soft` | `#B91C1C` / `#991B1B` / `#FEF2F2` | Destructive actions & errors (`6.47:1` / `7.9:1`) |

### Dark Theme (`html.dark-mode, body.dark-mode`)
| Token | Hex / Value | Usage & Contrast Role |
|---|---|---|
| `--stx-bg` / `--stx-surface` / `--stx-surface-elevated` | `#090E1A` / `#111827` / `#1E293B` | Dark canvas, cards, and elevated toolbars |
| `--stx-heading` / `--stx-body` / `--stx-muted` | `#F8FAFC` / `#CBD5E1` / `#94A3B8` | Crisp headings, `11.4:1` body, `6.8:1` muted labels |
| `--stx-border` / `--stx-border-strong` | `#334155` / `#475569` | Card outlines and dark input boundaries |
| `--stx-primary` / `--stx-primary-ink` / `--stx-primary-soft` | `#4F46E5` / `#C7D2FE` / `#1E1B4B` | High-visibility CTAs (`6.29:1` w/ white) & crisp indigo text (`10.6:1`) |
| `--stx-success-ink` / `--stx-success-soft` | `#6EE7B7` / `#064E3B` | Dark-mode emerald badges (`9.1:1`) |
| `--stx-warning-ink` / `--stx-warning-soft` | `#FDE68A` / `#78350F` | Dark-mode amber badges (`10.6:1`) |
| `--stx-danger-ink` / `--stx-danger-soft` | `#FECDD3` / `#881337` | Dark-mode rose badges (`8.4:1`) |

---

## 2. Typography, Spacing & Container System

- **Font Stack:** `Plus Jakarta Sans` (`600, 700, 800`) for display/headings (`--font-heading`), `Inter` (`400, 500, 600, 700`) for UI/body (`--font-body`), and `JetBrains Mono` (`400–700`) for IDs, certificate codes, prices, and numeric readouts (`--font-mono` + `.tnum`). Preconnect + Google Fonts `&display=swap` added across all 29 active HTML templates.
- **Fluid Type Scale (`design-tokens.css`):**
  - `--text-display`: `clamp(2.15rem, 4vw, 3.25rem)`
  - `--text-h1`: `clamp(1.65rem, 2.8vw, 2.35rem)`
  - `--text-h2`: `clamp(1.35rem, 2.2vw, 1.9rem)`
  - `--text-h3`: `1.2rem`, `--text-h4`: `1.05rem`, `--text-h5`: `0.95rem`, `--text-h6`: `0.85rem`
  - `--text-body-lg`: `1.125rem`, `--text-body`: `1rem`, `--text-body-sm`: `0.875rem`, `--text-caption`: `0.75rem`
- **Spacing Scale (`4px` grid):** `--space-1` (`4px`), `--space-2` (`8px`), `--space-3` (`12px`), `--space-4` (`16px`), `--space-5` (`20px`), `--space-6` (`24px`), `--space-8` (`32px`), `--space-10` (`40px`), `--space-12` (`48px`), `--space-16` (`64px`), `--space-20` (`80px`), `--space-24` (`96px`).
- **Z-Index Hierarchy:** Sticky (`100`), Navbar (`1000`), Dropdown (`1100`), Drawer Backdrop (`1990`), Drawer (`2000`), Modal (`2100`), Toast (`2200`).

---

## 3. Shared Component, SVG Artwork & Motion Foundation

- **Buttons & Interactive States ([components.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/components.css)):** Unified primary, secondary, outline, ghost, danger, icon (`44px`), small (`40px`), loading, disabled, and neutral hold-state (`.btn-hold-disabled`, `.pay-btn:disabled`) with consistent `:focus-visible` ring (`base.css:43-52`).
- **Cards, Empty States & Skeletons ([components.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/components.css)):** Enforced `16:9` locked `.course-img` headers with `.bg-grad-blue`, `.bg-grad-green`, `.bg-grad-teal` bridges and 2-line description clamping (`.course-desc-clamp`).
- **Original Category SVG Library ([icons.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/icons.js)):** Dedicated vector templates for **Programming**, **Web Development**, **Data Science**, **Mobile Development**, **UI/UX Design**, **Artificial Intelligence**, and a structured general fallback.
- **Motion System ([motion.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/motion.css)):** Standardized durations (`--dur-fast: 120ms`, `--dur-standard: 200ms`, `--dur-smooth: 300ms`, `--dur-entrance: 450ms`) with full `@media (prefers-reduced-motion: reduce)` suppression of transitions, keyframe pulses, shimmer skeletons, and transform lifts.
