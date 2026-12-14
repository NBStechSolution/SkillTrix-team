# SkillTrix — Phase 2: Actual Browser Visual Audit & Evidence Report

**Audit Date:** 2026-12-13  
**Browser Engine:** Isolated Puppeteer-managed Chromium (`Google Chrome for Testing`, Chromium-1259) + `axe-core` WCAG 2.0/2.1 A/AA  
**Evidence Captured:** **`62` PNG screenshots** stored in [screenshots/](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/) across `32` distinct page/state views.

---

## 1. Execution Conditions & Source Separation

To keep audit observations 100% honest and avoid false claims:

1. **Live Server Public Inspection (`http://127.0.0.1:5051`):**
   - Rendered **11 live guest/public views** backed by live Cloud Firestore (`skilltrix-afc26`, containing **11 published course documents**).
   - No live database records were modified.
2. **Isolated Mock Authenticated Inspection (`http://127.0.0.1:5099`):**
   - Booted an isolated local test instance (`backend/tests/mockStore.js` + `createServerApp({ NODE_ENV: 'development', ALLOW_PAYMENT_HOLD_ENROLL: 'false', ALLOW_DEMO_PAYMENTS: 'false' })`) with ESM shims for Firebase Auth/Firestore.
   - Rendered **11 authenticated Student views** and **10 authenticated Admin views** using seeded non-production fixture data (`uid_audit_student`, `uid_audit_admin`, `course_1` Bootcamp with 3 sample lessons).
3. **Browser Limitation Note:**
   - External video sample URLs (`commondatastorage.googleapis.com`) and production Google Firebase OAuth popups were intentionally not executed in isolated headless runs (resulting in the observed `"Unable to load lesson video"` retry fallback in `course-player`, which directly verified the offline error fallback UI!).

---

## 2. Viewport & Runtime Telemetry Matrix (`32` Views × `10` Requested Widths)

| Category | Views Tested | Viewports Audited | Reported `scrollWidth > innerWidth` | Console / JS Errors | Failed Network Requests | Light Mode `axe` Failing Views | Dark Mode `axe` Failing Views |
|---|---:|---|---|---|---|---:|---:|
| Live Guest (`127.0.0.1:5051`) | 11 | All 10 (`320x568`–`1920x1080`) on `index`, `courses`, `login`, `leaderboard`; 6 key viewports on rest | `0` *(Masked by `overflow-x: hidden` on `html`/`body`!)* | `0` *(except favicon in Lighthouse)* | `0` | 3 / 11 | 10 / 11 |
| Mock Student (`127.0.0.1:5099`) | 11 | Key 6 (`320`, `375`, `768`, `1024`, `1440`, `1920`) | `0` | `0` | `0` | 5 / 11 | 9 / 11 |
| Mock Admin (`127.0.0.1:5099`) | 10 | Key 6 (`320`, `375`, `768`, `1024`, `1440`, `1920`) | `0` *(Clipped inside `.table-card`!)* | `0` | `0` | 5 / 10 | 8 / 10 |
| **Total** | **32** | **10 viewports (`320px` to `1920px`)** | **0 (masked DOM)** | **0** | **0** | **13 / 32 (40.6%)** | **27 / 32 (84.4%)** |

> **Critical Measurement Caveat:** Automated `scrollWidth <= innerWidth` checks reported `0` overflow purely because `main.css:13,23`, `pages.css:994,1235`, and `admin-styles.css:6,289` enforce `overflow-x: hidden` / `overflow-x: auto`. Direct visual inspection of the rendered PNGs caught severe real right-edge clipping on `320px` mobile and sliced data tables on `375px` admin views!

---

## 3. Consolidated Visual Findings Verified Directly From PNG Screenshots

| # | Screenshot Proof | Visual / UX Defect Confirmed in Image | Severity | Root Cause (Verified File/Line) |
|---|---|---|---|---|
| 1 | [live-course-details-guest-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-course-details-guest-1440x900-light.png) | Clicking `"Preview"` on any course card while logged out lands on the `"Log In - SkillTrix"` screen instead of displaying syllabus & course details. | **P0** | [course-player.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/courses/course-player.js#L11) calls `requireAuth()` unconditionally on page boot. |
| 2 | [live-courses-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-courses-1440x900-light.png), [live-courses-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-courses-375x812-light.png) | Top 3 cards (`Complete Web Development`, `Complete Python`, `Canva Graphic Design`) have blank white headers with faint grey haze & invisible white line graphics; Card 4 (`Python Fundamentals`, Free) outputs `865` chars of copied Admin HTML (`"SkillTrix Logo ADMIN..."`), breaking card grid uniformity; `6` non-mobile courses are tagged `Mobile Dev` and `3` course titles appear twice. | **P1** | Live Firestore documents carry undefined `bg-grad-blue`/`bg-grad-green`/`bg-grad-teal` classes + raw DOM text in `description` + duplicate entries; [course-card.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/course-card.js) lacks CSS `line-clamp`. |
| 3 | [live-index-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-1440x900-light.png), [live-courses-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-courses-1440x900-light.png) | `.section-header.center` lays out badge pill, heading, and subtitle horizontally in three side-by-side columns instead of stacked centered copy. | **P2** | [main.css:501-506](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/main.css#L501-L506) applies `display: flex; justify-content: space-between;` without switching `.section-header.center` to `flex-direction: column`. |
| 4 | [live-index-320x568-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-320x568-light.png) | Right border/content of `.badge`, hero `<h1>`, `"Explore Courses"` CTA, and `.hero-showcase-card` clip visually at `320px`; navbar `"Log In"` wraps across 2 vertical lines (`Log` / `In`). | **P1** | Masked `overflow-x: hidden` (`main.css:13,23`) + fixed container widths/padding overflowing `320px`. |
| 5 | [live-index-768x1024-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-768x1024-light.png) | iPad Portrait (`768x1024`) collapses all course grids, feature cards, and hero actions into single full-width mobile columns, creating huge blank gaps. | **P2** | [main.css:989](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/main.css#L989) sets single-column rules at `@media (max-width: 768px)`, overriding the 2-column `1024px` breakpoint right at `768px`. |
| 6 | [mock-dashboard-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-dashboard-375x812-light.png), [mock-dashboard-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-dashboard-1440x900-light.png) | On `375px`, the circular `.ai-btn` physically sits on top of the 3rd KPI card (`Average Quiz Score 88%`) and an orphaned green presence dot floats at mid-right; mobile horizontal `.sidebar-nav` clips after 2 tabs (`Dashboard`, `Browse Courses`). Desktop `mock-dashboard` shows `0` Enrolled Courses alongside `1` Completed Certificate due to cold-start seed gap. | **P1** | [pages.css:555-576](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/pages.css#L555-L576) positions `.ai-btn` `fixed bottom:2rem; right:2rem` without viewport flow padding; [dashboard.css:47](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/dashboard.css#L47); [studentController.js:16](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/controllers/studentController.js#L16) doesn't call `ensureStarterCatalog()`. |
| 7 | [mock-course-player-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-course-player-375x812-light.png), [mock-course-player-1440x900-dark.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-course-player-1440x900-dark.png) | On mobile, curriculum modules/lessons (`Course Content`) sit ~`2,500px` at the very bottom beneath Pomodoro, Cloud Notes, Assignments, and Student Reviews. All nav-links/cards lose readability or fail `axe` dark contrast (`6` nodes). | **P1** | Stack ordering on `course-details.html` + `pages.css` places `.player-sidebar` below full vertical `.player-main` stack without tabs/accordion. |
| 8 | [mock-messages-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-messages-1440x900-light.png), [mock-messages-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-messages-375x812-light.png) | Sidebar header heading `"Messages"` collides directly with the `"Search contacts..."` input border with `0px` breathing space. | **P1** | [pages.css:1010-1018](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/pages.css#L1010-L1018) `.contacts-header` omits flex `gap` and vertical/two-row layout. |
| 9 | [mock-live-class-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-live-class-375x812-light.png), [mock-live-class-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-live-class-1440x900-light.png) | `"Width:"` label wraps on row 1 right side while its 3 stroke selector buttons & `"Eraser"` fall onto row 2 under `"Ink:"`. Session heading sits below canvas toolbar. | **P2** | Unwrapped flex toolbar in `live-class.html`; no dedicated control groups or mobile video-chat toggle bar polish. |
| 10 | [mock-admin-dashboard-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-dashboard-375x812-light.png), [mock-admin-courses-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-courses-375x812-light.png) | Admin tables on `375px` mobile slice headings (`"ENROLLED"` clipped to `"E"`) and cell text (`"No pending approvals"` clipped to `"No pending app"`), hiding Price/Status/Actions unless scrolled blind. | **P1** | `.table-card` wide desktop tables lack stacked mobile list cards or scroll shadow cues (`admin-styles.css:289`). |
| 11 | [mock-admin-payments-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-payments-1440x900-light.png), [mock-admin-students-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-students-1440x900-light.png) | Top-left white pill `.admin-logo-badge` crops `"ADMIN"` against the rounded white right border; payment `captured` status renders in red danger badge (`stx-pill-danger`); admin account appears inside Student Database table. | **P1** | [admin-styles.css:47-67](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-styles.css#L47-L67); [payments.html:99](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/payments.html#L99); [student-manager.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-js/student-manager.js). |
| 12 | [mock-admin-edit-course-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-edit-course-1440x900-light.png), [mock-admin-add-course-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-add-course-375x812-light.png) | Editing a 3-lesson course stretches `add-course.html` to `4,860px` vertically without steps/collapsing; `<select id="courseCategory">` & dynamic quiz selects fail critical `select-name` (`axe`: `3` to `7` violations). | **P0/P1** | [add-course.html:69](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/add-course.html#L69), [add-course.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-js/add-course.js) omit explicit label-`for`/`aria-label`. |
| 13 | [mock-checkout-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-checkout-1440x900-light.png) | Disabled `"Online Payments Temporarily On Hold"` CTA keeps pale mint background with white text, severely hurting contrast, while offering no free-course link CTA inside the summary box. | **P2** | `checkout.html:162` disables `#pay-now-btn` without switching button variant (`btn-secondary`/`neutral`) or actionable catalog fallback. |
| 14 | [live-404-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-404-1440x900-light.png) | `404.html` renders 3 buttons in a cramped `2 + 1` layout (`Back to Home`, `Browse Courses`, then centered `Student Dashboard` below) with a stripped 2-item navbar. | **P2** | Button container alignment in `404.html` + omitted `navbar.js`. |

---

## 4. Per-Screenshot Catalog Reference (`62` Captures)

- **Live Guest (`22` PNGs):**
  - `live-index-{320x568,375x812,768x1024,1440x900}-light.png` + `live-index-1440x900-dark.png`
  - `live-courses-{375x812,1440x900}-light.png` + `live-courses-1440x900-dark.png`
  - `live-course-details-guest-{375x812,1440x900}-light.png` (captured redirected Login page!)
  - `live-login-{375x812,1440x900}-light.png` + `live-login-1440x900-dark.png`
  - `live-signup-{375x812,1440x900}-light.png`
  - `live-forgot-password-1440x900-light.png`
  - `live-leaderboard-{375x812,1440x900}-light.png` + `live-leaderboard-1440x900-dark.png`
  - `live-verify-certificate-1440x900-light.png`
  - `live-404-1440x900-light.png` & `live-500-1440x900-light.png`
- **Mock Student (`24` PNGs):**
  - `mock-dashboard-{375x812,768x1024,1440x900}-light.png` + `mock-dashboard-1440x900-dark.png`
  - `mock-course-player-{375x812,1440x900}-light.png` + `mock-course-player-1440x900-dark.png`
  - `mock-checkout-{375x812,1440x900}-light.png`
  - `mock-my-orders-{375x812,1440x900}-light.png`
  - `mock-quiz-{375x812,1440x900}-light.png` + `mock-quiz-result-1440x900-light.png`
  - `mock-certificate-1440x900-light.png`
  - `mock-live-class-{375x812,1440x900}-light.png` + `mock-live-class-1440x900-dark.png`
  - `mock-messages-{375x812,1440x900}-light.png` + `mock-messages-1440x900-dark.png`
  - `mock-profile-{375x812,1440x900}-light.png` + `mock-complete-profile-1440x900-light.png`
- **Mock Admin (`16` PNGs):**
  - `mock-admin-dashboard-{375x812,768x1024,1440x900}-light.png` + `mock-admin-dashboard-1440x900-dark.png`
  - `mock-admin-courses-{375x812,1440x900}-light.png`
  - `mock-admin-add-course-{375x812,1440x900}-light.png` + `mock-admin-edit-course-1440x900-light.png`
  - `mock-admin-assignments-1440x900-light.png`
  - `mock-admin-students-{375x812,1440x900}-light.png`
  - `mock-admin-certificates-1440x900-light.png`
  - `mock-admin-payments-1440x900-light.png`
  - `mock-admin-reviews-1440x900-light.png`
  - `mock-admin-support-1440x900-light.png`
