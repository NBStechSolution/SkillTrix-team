# SkillTrix — Phase 14A: Accessibility Audit (WCAG 2.2 AA & Measured `axe-core` / Lighthouse Evidence)

**Tooling Executed:**
- Automated `axe-core` WCAG 2.0 / 2.1 Level A & AA scans across all **`32` rendered Chromium views** in both **Light** and **Dark** themes.
- **Lighthouse v13.8.0** Accessibility audits on live public URLs (`index` mobile/desktop, `courses` mobile, `login` mobile).
- **Keyboard & Focus Code Audit** across `modal.js`, `navbar.js`, `admin-auth.js`, and form markup (`<=44px` touch checks across `375x812`).

**Unverified Accessibility Scope:** Manual screen-reader speech verification (Apple VoiceOver / NVDA walkthrough) and real mobile pinch-zoom / physical screen-reader swipe testing remain **Unverified** during this automated audit stage.

---

## 1. Automated Score Summary

| Audit Target | Lighthouse Accessibility Score | Light `axe` Violations | Dark `axe` Violations | Primary Rule Failures |
|---|---:|---:|---:|---|
| `index.html` (Mobile / Desktop) | **95 / 100** | 1 (`color-contrast`, 19 nodes) | 1 (`color-contrast`, 29 nodes) | Pill contrast, `heading-order` (`<h3>` without `<h2>` / stat headings), nav contrast |
| `courses.html` (Mobile) | **91 / 100** | 2 (`aria-required-children` CRITICAL + `color-contrast`, 16 nodes) | 2 (`aria-required-children` CRITICAL + `color-contrast`, 24 nodes) | `.catalog-chips` `role="tablist"` missing `role="tab"`, missing `<main>` landmark, contrast |
| `login.html` (Mobile) | **94 / 100** | 0 | 1 (`color-contrast` `.forgot-pass`, 2 nodes) | Missing `<main>` landmark, dark forgot link |
| `dashboard.html` (Mock) | *Not LH-audited (Auth)* | 1 (`label-content-name-mismatch` on `#notification-bell`) | 2 (`color-contrast` `#user-rank-text` 3 nodes + `#notification-bell`) | Notification aria-label vs `"0"` count, pill contrast |
| `add-course.html` (Create & Edit Mock) | *Not LH-audited (Admin)* | **CRITICAL `select-name`** (3–7 nodes `#courseCategory` + dynamic `<select>`) | **CRITICAL `select-name`** + `color-contrast` (3–9 nodes) | `<label>` missing `for="..."` on category & dynamic quiz `<select>` |
| All `32` Page Summary | — | **13 / 32 views fail Light** | **27 / 32 views fail Dark** | **84.4%** dark-theme contrast non-compliance! |

---

## 2. Exact `axe-core` Violation Breakdown Across All `32` Views

### Critical Violations (`WCAG 4.1.2 Name, Role, Value` — Level A Blocker)
1. **`select-name` on `admin-panel/add-course.html:69` & `admin-panel/add-course.js` (`3` nodes on Create, `7` nodes on Edit):**
   - `<label>Category</label>` sits adjacent to `<select id="courseCategory">` without `for="courseCategory"`, and every dynamically inserted Quiz question card creates a `<select>` for `Correct Option` without matching `for`/`id` or `aria-label`. Screen readers announce `"combo box, collapsed"` with no field name!
2. **`aria-required-children` on `frontend/public/courses.html:57` (`1` critical node on Light & Dark):**
   - `<div class="catalog-chips" role="tablist" aria-label="Quick category filter">` contains bare `<button class="catalog-chip" data-cat-chip="...">` elements without `role="tab"` and `aria-selected="true|false"`. Either add `role="tab"` + `aria-selected` + roving arrow-key navigation OR change `.catalog-chips` container to a clean native filter `<div role="group">` with `aria-pressed`.

### Serious Violations (`WCAG 1.4.3 Contrast` & `2.5.3 Label in Name`)
3. **`color-contrast` Sitewide Pattern (`13` Light views, `27` Dark views):**
   - *Light Mode Failing Patterns:*
     - `.stx-pill-success` (`#10B981`/`#059669` on pastel tint `#ECFDF5` / white text `#FFFFFF` on `#10B981` = `~2.54:1`! Hits `index`, `course-player`, `certificate`, `manage-courses`).
     - `.stx-pill-danger` (`payments`, `my-orders` with red/pink text on soft rose).
     - `.stx-pill-warn` (`support.html` amber text on `#FEF3C7`).
     - `.course-meta-item > .tnum` muted grey text (`courses.html` `16` nodes).
     - `.error-code-badge` (`500.html`).
   - *Dark Mode Failing Patterns (`27` of `32` views!):*
     - `.nav-links a` (`courses`, `index` — up to `29` nodes failing!).
     - `.forgot-pass`, `.auth-inline-link`, `.login-btn` (`login`, `signup`, `forgot-password`, `my-orders`, `certificate`, `profile`).
     - `.stx-pill-brand`, `.stx-pill-success`, `.stx-pill-danger`, `.builder-badge`, `#user-rank-text`, `.student-id`, `.btn-edit`, `.btn-approve`, `.chat-msg > .chat-user` (`live-class`), `.contact-avatar` (`messages`).
4. **`label-content-name-mismatch` on `frontend/public/dashboard.html:18`:**
   - `#notification-bell` has `aria-label="Notifications"` while displaying text `"0"`, causing speech-to-text & screen readers mismatching accessible vs visible label. Fix: `aria-label="Notifications"` on icon only or `<span aria-hidden="true">` / `aria-label="Notifications, 0 unread"`.

### Moderate / Semantic & WCAG 2.2 AA Gaps
5. **Missing Landmarks (`landmark-one-main`) & Heading Skips (`heading-order`) (Lighthouse):**
   - `courses.html` and `login.html` use `<section>` instead of wrapping primary content in a single `<main>`. `index.html` jumps `<h1>` straight to `<h3>` inside hero stats.
6. **Sub-44px Touch Targets (`WCAG 2.5.8` & Ergonomics) (`375x812`):**
   - `13×13` auth checkboxes, `26×26` eye buttons, `30px` filter chips, `34×34` dark-mode toggles, `35px` Log In button, `17px` footer links.
7. **Inconsistent Visible Focus Rings & Motion Guards:**
   - Custom modals (`modal.js`) & admin drawer (`admin-auth.js`) restore focus & support `Escape` properly (positive!), while custom focus outlines need unified `:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }` across all dark/light themes, and `@media (prefers-reduced-motion: reduce)` should disable transform hover lifts & skeletons sitewide.
