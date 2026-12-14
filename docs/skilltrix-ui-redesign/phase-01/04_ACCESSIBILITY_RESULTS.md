# SkillTrix — UI/UX Redesign Phase 1: Accessibility Comparison (`axe-core` & Lighthouse)

**Verification Tools:** `axe-core` WCAG 2.0 / 2.1 Level A & AA automated scan across all **32 Chromium views** (both Light and Dark modes) + **Lighthouse v13.8.0** against live Express server (`127.0.0.1:5098`).  
**Epistemic Boundary:** Manual screen-reader testing (Apple VoiceOver / NVDA walkthrough) was **not** executed and remains **Unverified**.

---

## 1. Before vs. After `axe-core` Compliance Across All `32` Views

| Metric | Phase 0 Audit Baseline | Phase 1 Final Verified (`After`) | Delta / Outcome |
|---|---:|---:|---|
| **Light-Mode Views with `axe` Violations** | `13 / 32` (`40.6%` failing) | **`0 / 32` (`100%` passing)** | **Fixed all `13` failing views** |
| **Dark-Mode Views with `axe` Violations** | `27 / 32` (`84.4%` failing) | **`0 / 32` (`100%` passing)** | **Fixed all `27` failing views** |
| **Critical `select-name` (`add-course` Create/Edit)** | `3`–`7` nodes failing | **`0` violations** | Bound explicit `<label for>` + unique IDs |
| **Critical `aria-required-children` (`courses.html`)** | `1` critical node | **`0` violations** | Converted `.catalog-chips` to `role="group"` + `aria-pressed` |
| **`label-content-name-mismatch` (`#notification-bell`)** | `1` failing node | **`0` violations** | Marked visual `#notif-badge` dot `aria-hidden="true"` |
| **Missing `<main>` Landmark Violations** | Unflagged in Light views but penalized in LH (`courses`, `login`, etc.) | **`0` landmark violations** | Added `<main>` across all 12 public/student/auth pages |

---

## 2. Before vs. After Measured Lighthouse v13.8.0 Comparison

*(Before baseline from [12_PERFORMANCE_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/12_PERFORMANCE_AUDIT.md) on `127.0.0.1:5051`; After measured on updated codebase `127.0.0.1:5098` using identical Chromium engine).*

| Audit Target | Performance (Before → After) | Accessibility (Before → After) | Best Practices (Before → After) | SEO (Before → After) | Console Error Score (`errors-in-console`) | `FCP` / `LCP` / `TBT` / `CLS` (After) |
|---|---:|---:|---:|---:|---:|---|
| **`index-mobile`** | `99` → **`100`** | `95` → **`100`** | `96` → **`100`** | `91` → **`100`** | Pass (`1.0`, fixed missing favicon 404) | `0.3s` / `0.3s` / `0 ms` / `0.003` |
| **`index-desktop`** | `87` → **`100`** | `95` → **`100`** | `96` → **`100`** | `91` → **`100`** | Pass (`1.0`) | `0.2s` / `0.2s` / `0 ms` / `0` |
| **`courses-mobile`** | `100` → **`100`** | `91` → **`100`** | `96` → **`100`** | `91` → **`100`** | Pass (`1.0`) | `0.2s` / `0.2s` / `0 ms` / `0.003` |
| **`login-mobile`** | `100` → **`100`** | `94` → **`100`** | `96` → **`100`** | `91` → **`100`** | Pass (`1.0`) | `0.2s` / `0.2s` / `0 ms` / `0` |

> **Measurement Context Note:** Both Before and After Lighthouse scores reflect local Express loopback execution (`localhost`). Production public internet latencies, CDN asset transfer times on Render, and external Google Font network timing are excluded from local runs.

---

## 3. Touch Target & Keyboard Focus Summary (`375×812`)

- **Fixed Touch Targets (`WCAG 2.5.8`):** Increased clickable `.checkbox-row` wrapper height (`44px`), password visibility buttons (`40px`), `.btn-sm` (`40px`), `.category-chip` (`40px`), `.theme-btn` / `.mobile-menu-btn` (`44px` mobile), and desktop/mobile header `.login-btn` padding (`auth.css`, `components.css`, `main.css`).
- **Remaining Small Controls Detected at `375×812` (`smallTargets` metric `< 36×36px` raw bounding box):**
  - `live-login`, `live-signup`, `mock-complete-profile` (`1` native checkbox box `18×18px` centered inside the larger clickable `44px` `<label class="checkbox-row">` hit target).
  - `mock-quiz` (`4` native `<input type="radio">` circles inside full-row `52px+` clickable `.option` labels).
  - `mock-live-class` (`7` circular ink swatches & brush width buttons inside `.whiteboard-tools` — scheduled for touch-target expansion alongside Phase 2 Live Classroom polish).
- **Focus & Motion:** Unified `:focus-visible` outline (`2px solid var(--stx-primary-ink)`) + box-shadow ring across all buttons, links, inputs, selects, and `[tabindex]` elements (`base.css:43-52`), with reduced-motion suppression in [motion.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/motion.css).
