# SkillTrix — Master 360-Degree UI/UX Deep Audit & Redesign Masterplan

**Project:** SkillTrix EdTech Platform (`edtech-platform/`)  
**Audit Type:** Complete 18-Phase UI/UX, Visual, Mobile, Accessibility, Performance & Redesign Planning Audit *(Read-Only — Zero Application Code Modified)*  
**Audit Date:** 2026-12-13  
**Deliverables Folder:** [docs/skilltrix-ui-ux-audit/](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/) (`17` detailed reports + `62` PNG screenshots in [screenshots/](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/))

---

## 1. Executive Summary & Verification Methodology

| Audit Metric | Verified Value | Verification Basis / Boundary |
|---|---:|---|
| **UI Source Files Analyzed** | **74 files** (`12,894` lines / `499,070` bytes) | Static file scan across `frontend/` (`60`) & `admin-panel/` (`14`): `30` `.html`, `34` `.js`, `8` `.css`, `1` `.svg`, `1` `.json` |
| **Pages / Views Visually Inspected** | **32 rendered views** across **30 HTML files** | `11` Live Guest views (`http://127.0.0.1:5051`) + `11` Isolated Mock Student + `10` Isolated Mock Admin views (`http://127.0.0.1:5099` with `mockStore.js` & local Firebase ESM shims) |
| **Visual Screenshots Captured** | **62 PNG screenshots** | Headless Chromium (`Google Chrome for Testing` / Puppeteer) across viewports `320x568` to `1920x1080` in Light & Dark modes |
| **Lighthouse v13.8.0 Benchmarks** | **4 live runs** (`index` m/d, `courses` m, `login` m) | Live `127.0.0.1:5051` measurements; authenticated & streaming metrics remain estimates/unmeasured |
| **WCAG `axe-core` Automated Scans** | **32 views × Light & Dark** | **`13 / 32`** views fail in Light Mode; **`27 / 32`** fail in Dark Mode (`84.4%`); Manual screen reader voice testing unverified |
| **Confirmed Issues (`P0`–`P4`)** | **42 total** (`3 P0`, `14 P1`, `14 P2`, `6 P3`, `5 P4`) | Strict evidence mapping (no hypothetical bugs) |
| **Overall UI Score / Overall UX Score** | **58 / 100** (UI) · **54 / 100** (UX) | 15-category rubric (Mobile **`49/100`**, Accessibility **`58/100`**, Measured Public Perf **`88/100`**, Commercial UI/UX Readiness **`51/100`**) |
| **Recommended Brand Concept** | **Concept A — Precision Tech Academy** | Weighted score `94.2 / 100`; builds smoothly on Indigo/Cyan SVG mark with WCAG AA tokens |
| **Estimated Redesign Effort** | **~92 hours (`Stages 1–15`)** | `~68h` core UI/UX fix & MVP polish (`Stages 1–12`) + `~24h` motion, A11y/perf & regression QA |

---

## 2. Verification Separation & Unverified Scope

- **Live Runtime Verified (`127.0.0.1:5051`):** `11` guest HTML pages, Lighthouse v13.8.0 Core Web Vitals/SEO/BP/A11y, read-only Firestore inspection of **`11` live course documents** (`skilltrix-afc26`). Zero live data was written or modified.
- **Isolated Mock Verified (`127.0.0.1:5099`):** `21` authenticated Student/Admin views (`uid_audit_student`, `uid_audit_admin`, `course_1` sample syllabus, `payments`, `certificates`, `reviews`, `contacts`, `assignments`, `announcements`) rendered cleanly with `0` console JS errors and `0` failed requests.
- **Confirmed Explicitly Unverified Items:**
  1. Manual assistive technology walkthroughs (VoiceOver on macOS/iOS, NVDA on Windows).
  2. Physical mobile device touch/drag drawing latency on `live-class.html` canvas & virtual keyboard resize behavior under iOS Safari / Chrome Android.
  3. Live Firebase Phone Auth OTP UI flow (enabled in Firebase Console, **no UI exists** in `login.html`/`signup.html`).
  4. Live Razorpay interactive Checkout modal & webhook UX *(kept **on hold** per product instruction: `ALLOW_DEMO_PAYMENTS=false`, `ALLOW_PAYMENT_HOLD_ENROLL=false`)*.
  5. Cold-load video buffering & authenticated Lighthouse profiling on `dashboard`, `course-details`, and `live-class`.

---

## 3. Existing Architecture & Page-by-Page Audit Summary

### 3.1 File & Stylesheet Map
- **HTML (`30` files, `4,646` lines):** `20` in `edtech-platform/frontend/public/` + `10` in `edtech-platform/admin-panel/`.
- **JavaScript (`34` files, `3,492` lines):** `9` reusable components (`navbar.js`, `footer.js`, `course-card.js`, `icons.js`, `modal.js`, `toast.js`, `skeletons.js`, `quiz-card.js`, `review-card.js`), `9` core scripts (`api.js`, `auth.js`, `auth-errors.js`, `config.js`, `courses.js`, `darkmode.js`, `leaderboard.js`, `payments.js`, `presence.js`), `12` feature scripts (`home/*`, `courses/*`, `quiz/*`, `certificates/*`), `4` admin controllers (`admin-auth.js`, `add-course.js`, `certificate-unlock.js`, `student-manager.js`).
- **CSS (`8` files, `4,733` lines / `107,266` bytes):** Notably **`pages.css` alone consumes `2,133` lines (`54,014` bytes = `50.3%` of all CSS bytes)** across unrelated features; **`admin-styles.css` (`726` lines)** duplicates badge/table rules separately from `components.css`; `darkmode.css` is only `16` lines while real dark rules scatter across `tokens.css`, `main.css`, `pages.css`, and `admin-styles.css`.
- **Brand Asset (`1` SVG):** [skilltrix-logo.svg](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/assets/skilltrix-logo.svg) (`40x40` indigo-cyan mortarboard icon).

### 3.2 Page-by-Page Status & Redesign Priorities Across All 32 Views

| Surface | Verdict | Confirmed Issues | Retain | Redesign / Remove |
|---|---|---|---|---|
| `index.html` | **Needs Overhaul** (`52/100`) | `50+/10k+` drops to `11+/3+`; hardcoded React showcase not in live DB; `BigBuckBunny.mp4` demo modal; hardcoded `Aarav Kulkarni`/`Priya Sharma` reviews; `.section-header.center` horizontal row; all `11` live courses dumped (`5,823px`); `320px` clipping. | Hero headline CTA pair, clean `.tnum` stat typography, wired Contact & Newsletter POST forms. | Remove inflated counters, fake testimonials & `BigBuckBunny`; cap featured grid to 3–6 courses; add Category Strip, How It Works, Certificate Spotlight, FAQ & `<main>`. |
| `courses.html` | **Failing Trust & A11y** (`46/100`) | Live DB has **3 duplicate titles** (`Canva`, `Web Dev`, `Python`), **6 non-mobile courses in `Mobile Dev`**, **`865`-char pasted Admin HTML** in `"Python Fundamentals"`, **`bg-grad-*` broken white headers** on cards 1–3, fake `4.9 (0)` ratings, critical **`aria-required-children`** on `.catalog-chips`, missing `<main>`. | Live debounced Search, Category/Sort query wiring, `skeletons.js` shimmer loader. | Fix DB data & card line-clamping; replace `role="tablist"` with `role="group"` + `aria-pressed`; add `bg-grad-*` CSS fallbacks + 6 distinct category SVGs; replace `4.9 (0)` w/ `"New"`. |
| `course-details.html` (Guest Preview) | **BROKEN P0** (`UIX-001`) | `course-card.js` links `"Preview"` -> `course-details.html?id=...`, where `course-player.js:11` calls `requireAuth()` and **bounces every visitor straight to `login.html`**! | Public course JSON endpoint `GET /api/courses/:id`. | Render full public **Course Landing / Syllabus Preview** (`!isEnrolled` mode: outcomes, modules outline, reviews, enroll card) without forcing login. |
| `course-details.html` (Enrolled Player) | **Mixed** (`62/100`) | **All 11 live DB courses have `0` modules (`UIX-002`)**; mobile pushes `"Course Content"` ~`2,500px` below Reviews; **`course-player.js:619-694` contains a duplicated dead copy of `loadAssignments()`** inside `reviewForm` submit! | Speed (`1.0–2.0x`), Space/Arrow hotkeys, video retry fallback (`Retry Video`), progress resume, Pomodoro, Notes, Assignments. | Delete dead duplicate lines `619–694`; move to **Tabbed Player (`Curriculum | Notes | Assignments | Reviews | AI Tutor`)** so Curriculum sits right beneath mobile video; add debounced notes & Theater toggle. |
| `login` / `signup` / `forgot` / `complete-profile` | **Good Base w/ Friction** (`64/100`) | `forgot-password.html` breaks parity (`.auth-card-centered` vs `.auth-split-shell`); `login`/`signup` repeat logo 3x; dark link contrast fails `axe`; `complete-profile.html:46` makes WhatsApp checkbox `required`; `13×13`/`26×26` targets; missing Phone OTP UI. | Accessible `auth-errors.js` copy, Google OAuth, show/hide toggle. | Unify `forgot-password` on `.auth-split-shell`; remove repeated top logos; expand eye/checkbox hitboxes to `44px`; decouple optional WhatsApp alerts from mandatory consent. |
| `dashboard.html` | **Mobile Broken** (`56/100`) | `375px`: `.ai-btn` covers `"Average Quiz Score 88%"` KPI + orphan green dot; `.sidebar-nav` horizontal scroll hides 6 nav tabs; `notification-bell` `label-content-name-mismatch`; cold-start seed mismatch (`studentController.js:16` shows `0 enrolled` + `1 cert`!). | Clean desktop KPI row, real-time Firestore `announcements` bell, AI study chat. | Add **"Continue Learning" resume hero**, safe bottom mobile tab bar + drawer (`0` overlap), dock AI Tutor inside player/header, fix `ensureStarterCatalog()` in dashboard controller. |
| `checkout` / `my-orders` / `profile` | **Moderate Gaps** | Checkout hold button white text on pale mint looks washed out & lacks Free-course CTA; `my-orders.html:164` flags `"captured"` payments as red error pill; `profile.html` (`1,623px` tall mobile) buries Billing at bottom. | Hold safety guard (`ALLOW_DEMO_PAYMENTS=false`), `0` GST calc math, Firebase `requires-recent-login` re-auth flow & safe account delete modal. | Neutral secondary hold button + `"Browse Free Course"` CTA; map `captured` -> green pill; add tabs to `profile.html` (`Profile | Security | Referrals | Billing`). |
| `quiz` / `quiz-result` / `certificate` / `verify` | **Strongest Core** | `quiz` lacks question jump palette / `1–4` keys / final confirm; `quiz-result` (`88%` ring) lacks answer review & retake option; `certificate.html` lacks Issue Date, Instructor & printed verify URL; `verify-certificate.html` scored **0 `axe` Light/Dark errors**! | Clean quiz card typography, SVG score ring, QR code + PDFKit export, public instant cert verify. | Add quiz palette + answer review; upgrade web certificate visual framing (seal hairline, printed date + URL); add sample preview guide on `verify-certificate.html`. |
| `live-class` / `messages` | **Layout Collisions** | `messages` `"Messages"` heading collides `0px` against `"Search contacts..."` box (`pages.css:1010`); `live-class` wraps `"Width:"` label onto previous row on mobile & puts Session Info below whiteboard canvas; chat usernames fail dark `axe`. | Real Socket.io whiteboard strokes (mouse/touch Pointer Events), Firestore chat, Admin Live Polls. | Fix `.contacts-header` `gap: 0.75rem`; stack Ink & Width rows cleanly; lift Session Header above canvas; dark chat name contrast fix. *(Future P4: WebRTC Video/Screen Share).* |
| `404.html` / `500.html` | **Minor Polish** | `404` places 3 CTAs in `2 + 1` orphan wrap; minimal header omits `navbar.js` links; `.error-code-badge` contrast `axe` warning. | Crisp centered recovery messaging & working retry/home links. | Use shared `navbar.js` + balanced CTA button row + AA pill contrast. |
| **Admin Panel (`10` HTML files)** | **Functional w/ A11y & Mobile Bugs** (`55/100`) | **Critical `select-name`** (`#courseCategory` + quiz selects in `add-course`); **`4,860px`** monolithic edit form; `375px` sliced tables (`"E"`, `"No pending app"`); clipped white `"ADMIN"` pill (`admin-styles.css:47`); `"captured"` red payment badges (`payments.html:99`); raw `course_1` ID in Assignments; Admin account listed in `students.html`. | Accessible slide-over drawer (`admin-auth.js` Esc & focus restore), confirm modals (`modal.js`), clean Dark Overview (`0` axe errors), Assignment/Cert workflows. | **4-Step Course Creation Wizard + Accordions**, bind all `<label for>` attributes, `data-label` responsive stacked mobile table cards, flat dark sidebar logo lockup (drop white pill), map IDs to titles & fix `captured` pill. |

---

## 4. Before Visual Evidence Highlights (`62` Captures Audited)

*(All images located in [docs/skilltrix-ui-ux-audit/screenshots/](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/))*

- **Public & Landing:** [live-index-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-1440x900-light.png) (`.section-header.center` horizontal columns, `11`-course dump), [live-index-320x568-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-320x568-light.png) (right-edge clipping under `overflow-x: hidden`, wrapped `Log In`), [live-index-768x1024-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-768x1024-light.png) (single-column iPad collapse).
- **Catalog & Preview Bug:** [live-courses-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-courses-375x812-light.png) (broken white `bg-grad-*` cards 1–3, `"Python Fundamentals"` 865-char HTML card dump), [live-course-details-guest-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-course-details-guest-1440x900-light.png) (`Preview` bounces guests onto Login!).
- **Student Authenticated Mobile & Dark:** [mock-dashboard-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-dashboard-375x812-light.png) (`.ai-btn` covering KPI #3, horizontal clipped pill strip), [mock-course-player-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-course-player-375x812-light.png) (Curriculum buried at bottom), [mock-messages-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-messages-1440x900-light.png) (`MessagesSearch contacts...` zero-gap collision), [mock-live-class-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-live-class-375x812-light.png) (split `"Width:"` toolbar wrap), [mock-checkout-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-checkout-1440x900-light.png) (low-contrast mint hold button).
- **Strong Positive Baselines to Keep:** [mock-quiz-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-quiz-1440x900-light.png), [mock-quiz-result-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-quiz-result-1440x900-light.png), [mock-certificate-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-certificate-1440x900-light.png), [live-verify-certificate-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-verify-certificate-1440x900-light.png).
- **Admin Issues:** [mock-admin-dashboard-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-dashboard-375x812-light.png) (`No pending app` table clipping), [mock-admin-courses-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-courses-375x812-light.png) (`ENROLLED` sliced to `E`), [mock-admin-payments-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-payments-1440x900-light.png) (cropped `"ADMIN"` pill + red `captured` badge), [mock-admin-edit-course-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-admin-edit-course-1440x900-light.png) (`4,860px` form stack).

---

## 5. Design Direction, Color Tokens & Design System

### 5.1 Evaluated Design Concepts (Full comparison in [03_BRAND_IDENTITY.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/03_BRAND_IDENTITY.md))
- **Concept A — Precision Tech Academy (`RECOMMENDED`, Weighted `94.2 / 100`):** Linear/Stripe precision paired with Coursera structural clarity. Retains SkillTrix's Indigo-Cyan mortarboard identity cleanly while eliminating broken neon gradients, fixing every Light/Dark AA contrast fail, adding `Plus Jakarta Sans` + `Inter` + `JetBrains Mono`, and unifying Student & Admin shells.
- **Concept B — Warm Editorial Cohort Studio (`83.0 / 100`):** Paper-warm executive mentorship (`#FAF8F5`, `#0F766E` pine). High conversion empathy, but depends on real human mentor photography absent from current DB.
- **Concept C — Monochrome Atelier (`84.6 / 100`):** Minimal editorial zinc (`#09090B`/`#2563EB`). Ultra-clean, but feels too austere for Indian student cohort acquisition vs Udemy/Scaler/NxtWave benchmarks.

### 5.2 Contrast-Verified Color Palette (`Concept A`)

| Token | Light Mode HEX | Contrast Guarantee | Dark Mode HEX | Contrast Guarantee |
|---|---|---|---|---|
| Canvas / Elevated Surface | `#F8FAFC` / `#FFFFFF` / `#F1F5F9` | Clean layered elevation | `#0B1120` / `#111827` / `#1E293B` | Distinct surface steps |
| Text Primary / Muted | `#0F172A` / `#475569` | `17.8:1` / `7.4:1` AA/AAA | `#F8FAFC` / `#CBD5E1` | `16.9:1` / `11.4:1` AA/AAA |
| Brand Primary / Text Link | `#4338CA` / `#3730A3` | `8.3:1` white button text | `#4F46E5` / `#A5B4FC` | `6.3:1` btn / `8.6:1` link |
| Tech Accent | `#0284C7` | `4.6:1` | `#38BDF8` | High visibility on dark |
| Success Pill (`fg` on `bg`) | `#065F46` on `#ECFDF5` | **`7.1:1` (Fixes `light` fails)** | `#6EE7B7` on `#064E3B` | **`9.1:1` (Fixes `dark` fails)** |
| Warning Pill (`fg` on `bg`) | `#92400E` on `#FFFBEB` | **`7.6:1`** | `#FDE68A` on `#78350F` | **`10.6:1`** |
| Danger Pill (`fg` on `bg`) | `#9F1239` on `#FFF1F2` | **`8.0:1`** | `#FECDD3` on `#881337` | **`8.4:1`** |
| Borders & Focus Ring | `#E2E8F0` / `#4F46E5` | Visible `:focus-visible` | `#334155` / `#818CF8` | Visible in Dark Mode |

### 5.3 Typography, Spacing, Radii, Breakpoints & Z-Index
- **Typography:** Display `--font-display: 'Plus Jakarta Sans', 'Inter', sans-serif`; UI `'Inter', sans-serif`; Code/IDs/Timers `'JetBrains Mono', monospace` with `.tnum` (`font-variant-numeric: tabular-nums`). Fluid `<h1>` `clamp(2rem, 3.8vw, 3.25rem)` at `-0.03em` tracking; sequential heading levels only.
- **4px Spacing & Touch Minimums:** `--sp-1..20` (`4px` to `80px`); minimum interactive touch hitbox **`44×44px`** on mobile (`16px` `<input>` font-size preventing iOS focus zoom); radii `6px` / `10px` / `14px` / `18px`.
- **Breakpoints (`max-width: 767px` fix):** Move single-column collapse from `768px` -> `767px` so exact `768x1024` iPad portrait preserves 2-column grids; constrain max desktop container at `1320px`.
- **Motion System (Details in [13_ANIMATION_RECOMMENDATIONS.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/13_ANIMATION_RECOMMENDATIONS.md)):** Compositor-only `140ms` / `220ms` / `320ms` curves (`cubic-bezier(0.22, 1, 0.36, 1)`), universal skeleton loaders across tables, SVG ring fill on quiz completion, and global `@media (prefers-reduced-motion: reduce)` disable rule.

---

## 6. Mobile Navigation & Separate App Shell Strategy

- **Public Visitor Nav (`index`, `courses`, `leaderboard`, `verify`):** Clean sticky header + search bar trigger + `44x44` hamburger opening right drawer with `Esc` close & full safe-area padding.
- **Student Mobile Nav (Replaces clipped `.sidebar-nav` pills & overlapping `.ai-btn`):** Compact context header (Bell drawer + secondary drawer `Orders / Leaderboard / Profile / Logout`) + **Fixed Bottom Safe-Area Bar (`<=767px`):** `Home · Courses · Live · Messages · Account`. AI Study Assistant moves cleanly into a Course Player tab + Dashboard top trigger (**0 overlaps**).
- **Admin Mobile Nav & Tables:** Retain `admin-auth.js` slide-over drawer (fixing `"ADMIN"` clipped white badge into crisp dark-nav lockup) + CSS `data-label` responsive stacked row cards (`<=767px`) so ZERO columns (`ENROLLED`, `SCORE`) get sliced off.

---

## 7. Measured Lighthouse Performance & Accessibility Telemetry

| Measured Live Page (`127.0.0.1:5051`) | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | Key Actionable Bottlenecks Found |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `index` (Mobile) | **99** | **95** | **96** | **91** | 1.7s | 1.7s | 0ms | 0.006 | `/favicon.ico` 404, missing `meta description`, `heading-order`, contrast, `unsized-images`, `80 KiB` uncached static files |
| `index` (Desktop) | **87** | **95** | **96** | **91** | 1.6s | 1.6s | 0ms | 0.007 | Same + `~129 KiB` unused eager Firebase SDK JS on guest initial load |
| `courses` (Mobile) | **100** | **91** | **96** | **91** | 1.5s | 1.5s | 0ms | 0.002 | **`aria-required-children`** (`.catalog-chips`), missing `<main>`, `~130 KiB` unused Firebase JS, contrast |
| `login` (Mobile) | **100** | **94** | **96** | **91** | 1.5s | 1.5s | 0ms | 0.001 | Missing `<main>`, `/favicon.ico` 404, missing `meta description`, `~129 KiB` unused Firebase JS |

---

## 8. End-to-End User Journey Health & Flowcharts

```mermaid
flowchart TD
  V["Guest Visitor (index / courses)"] -->|"Clicks Preview (Broken P0)"| L1["course-player.js:11 requireAuth() -> Forced Login Redirect"]
  V -->|"Free Course Enroll"| P1["Course Player -> Live DB modulesCount = 0 (Empty Player P0)"]
  L2["Student Mobile (dashboard.html)"] --> P2[".ai-btn covers KPI #3; nav clips to 2 pills"]
  P2 --> P3["course-details.html mobile: Curriculum buried 2,500px below reviews"]
  P3 --> Q["Quiz -> Result Ring -> Admin Unlock -> PDF & Verify ID (Works!)"]
```

*(Complete step-by-step table + 3 Mermaid workflows documented in [14_USER_JOURNEYS.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/14_USER_JOURNEYS.md)).*

---

## 9. Complete Prioritized Issue Matrix (`42` Confirmed Items) & Rubric Scorecard

### 9.1 Full 15-Dimension Evidence Scorecard (`/100`)
- Overall UI Quality: **58** · Overall UX Quality: **54** · Landing Page: **52** · Authentication: **64** · Student Dashboard: **56** · Admin Dashboard & Panel: **55** · Course Discovery: **46** · Learning Experience: **62** · Mobile Responsiveness: **49** · Accessibility (Auto WCAG 2.2 AA): **58** · Public Cold Performance (Measured LH): **88** · Brand Consistency: **60** · Visual Hierarchy: **61** · Professional Appearance: **60** · Commercial UI/UX Readiness: **51**.

### 9.2 Consolidated Issue Summary Table (`3 P0`, `14 P1`, `14 P2`, `6 P3`, `5 P4`)

| Priority | IDs & Concise Summaries (Full File/Line/Acceptance Table in [15_ISSUE_TRACKER.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/15_ISSUE_TRACKER.md)) |
|---|---|
| **P0 (`3`)** | **UIX-001** Guest `"Preview"` bounces unconditionally to `login.html` (`course-player.js:11`); **UIX-002** All `11` live Firestore courses have `modulesCount: 0`; **UIX-003** Critical `select-name` unlabeled `#courseCategory` & quiz `<select>` (`add-course.html:69`, `add-course.js`). |
| **P1 (`14`)** | **UIX-004** Live duplicates (`3` pairs), `6` miscategorized in `Mobile Dev`, `865`-char HTML dump in `"Python Fundamentals"`; **UIX-005** Undefined `bg-grad-*` white-on-white headers; **UIX-006** Dark (`27/32`) & Light (`13/32`) `axe` contrast failures; **UIX-007** Critical `aria-required-children` on `.catalog-chips` (`courses.html:57`); **UIX-008** Mobile `.ai-btn` covers KPI #3 + clipped pill bar + cold-start `0 enrolled` (`dashboard.html:99`, `studentController.js:16`); **UIX-009** Mobile player buries curriculum `2,500px` at bottom + duplicate dead `loadAssignments()` (`course-player.js:619-694`); **UIX-010** `320px` clipping masked by `overflow-x: hidden` (`main.css:13,23`); **UIX-011** `375px` sliced admin tables (`admin-styles.css:289`); **UIX-012** `50+/10k+` flash, `BigBuckBunny.mp4`, unverified testimonials (`index.html`); **UIX-013** `Messages` title collides with search box (`pages.css:1010`); **UIX-014** `"captured"` payments rendered in red danger badge (`payments.html:99`, `my-orders.html:164`); **UIX-015** Monolithic `4,860px` edit form lacking wizard/autosave; **UIX-016** Missing `<main>`, heading skips & bell ARIA mismatch; **UIX-017** `~130 KiB` eager unused Firebase JS, favicon `404`, missing meta descriptions, unminified assets. |
| **P2 (`14`)** | **UIX-018** `.section-header.center` horizontal row (`main.css:501`); **UIX-019** `768px` tablet collapses to 1 column (`main.css:989`); **UIX-020** `.admin-logo-badge` crops `"ADMIN"` (`admin-styles.css:47`); **UIX-021** Synthetic `4.9 (0)` ratings & unclamped cards; **UIX-022** `forgot-password` layout drift + forced `required` WhatsApp box + no Phone OTP UI; **UIX-023** Pale low-contrast Hold button (`checkout.html:162`); **UIX-024** Live-class `"Width:"` mid-row wrap & info below canvas; **UIX-025** Admin account in Student table + missing dates/drawer; **UIX-026** Raw `course_1` ID in Published Assignments; **UIX-027** Web certificate missing date/instructor/verify URL; **UIX-028** Sub-44px mobile touch controls (`13×13`–`36px`); **UIX-029** Unbalanced `404` `2+1` CTAs & minimal utility headers; **UIX-030** Homepage dumps all 11 courses (`5,823px`); **UIX-031** Notes lack debounced autosave/timestamps & Quiz result omits explanation breakdown/retake. |
| **P3 (`6`)** | **UIX-032** `unsized-images`; **UIX-033** Missing admin chart trends/search/pagination; **UIX-034** Partial `prefers-reduced-motion` + overscaled `.ai-btn:hover`; **UIX-035** 3x split-auth logo repeat; **UIX-036** Quiz missing jump palette/`1–4` hotkeys; **UIX-037** Long un-tabbed mobile `profile.html`. |
| **P4 (`5`)** | **UIX-038** WebRTC live audio/video/recordings; **UIX-039** Theater mode/PiP/transcripts; **UIX-040** Streaks/weekly goal rings/heatmap; **UIX-041** Dedicated Instructor workspace; **UIX-042** Player-embedded AI tutor tab & quiz helper. |

---

## 10. 15-Stage Redesign Roadmap & Features to Preserve

| Stage Group | Coverage | Key Deliverables | Estimated Hours |
|---|---|---|---:|
| **Phase A — Foundation (`Stages 1–2`)** | Brand Tokens, Favicons, Nav, `320px`/`768px` Fix, `44px` Hitboxes | Contrast-clean `tokens.css`/`components.css`, fixed `.section-header`, mobile drawer & card clamping | **11h** |
| **Phase B — Acquisition & Conversion (`Stages 3–5`)** | Landing Page, Unified Auth, Public Syllabus Preview (`P0`), Card Media Fix | Authentic hero/FAQ/cert spotlight, clean `.auth-split-shell`, **guest Preview page (`UIX-001`)**, deduplicated catalog hygiene | **20h** |
| **Phase C — Core Learning Loop (`Stages 6–8`)** | Action-First Dashboard, Tabbed Course Player, Quiz & Certificate Polish | Resume Hero, mobile bottom tabs (no `.ai-btn` overlap!), Curriculum above mobile fold, cleaned `course-player.js`, upgraded Certificate template | **22h** |
| **Phase D — Admin, Live & Mobile Polish (`Stages 9–12`)** | Admin SaaS Shell, 4-Step Course Builder Wizard (`P0`), Live/Messages Fixes, Mobile Ergonomics | Clean dark `"ADMIN"` brand lockup, mobile `data-label` table cards, fixed `"captured"` pills, accessible **4-Step Wizard**, clean `Messages` & `Live Class` toolbars | **26h** |
| **Phase E — Motion, A11y, Perf & QA (`Stages 13–15`)** | Motion Curves, Lazy Firebase Guest SDK, Split `pages.css`, Visual/E2E Sign-off | `0` Light/Dark `axe` issues across `32` views, Lighthouse >= `98` Perf / `100` SEO & BP, zero visual regressions | **13h** |
| **Total Roadmap Effort** | **All 15 Stages (`Stages 1–15`)** | Full Commercial UI/UX Transformation (keeping Payments safely on hold) | **~92h** |

### Must-Preserve Working Capabilities
1. Existing backend API contracts, Role-Based Auth guards (`requireAuth`), Firebase Auth email/Google flows, and re-authentication rules (`auth/requires-recent-login`).
2. Hold-state Razorpay protection (`ALLOW_DEMO_PAYMENTS=false`, `ALLOW_PAYMENT_HOLD_ENROLL=false`), free-course instant enroll, `18%` GST order calculation, and referral code validation (`AARAV321`-style discounts).
3. Video playback timestamp resume, speed controls, Space/Arrow shortcuts, Pomodoro, cloud notes, assignment submissions/grading, MCQ quiz threshold (`40%+` pass), PDFKit QR generation + `verify-certificate.html` ID verification, and Socket.io whiteboard/chat/announcements.

---

## 11. Complete Audit Document Index (`17` Sub-Reports)

1. [01_COMPLETE_PAGE_INVENTORY.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/01_COMPLETE_PAGE_INVENTORY.md)
2. [02_VISUAL_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/02_VISUAL_AUDIT.md)
3. [03_BRAND_IDENTITY.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/03_BRAND_IDENTITY.md)
4. [04_LANDING_PAGE_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/04_LANDING_PAGE_AUDIT.md)
5. [05_AUTHENTICATION_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/05_AUTHENTICATION_AUDIT.md)
6. [06_STUDENT_DASHBOARD_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/06_STUDENT_DASHBOARD_AUDIT.md)
7. [07_COURSE_EXPERIENCE_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/07_COURSE_EXPERIENCE_AUDIT.md)
8. [08_LEARNING_INTERFACE_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/08_LEARNING_INTERFACE_AUDIT.md)
9. [09_ADMIN_PANEL_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/09_ADMIN_PANEL_AUDIT.md)
10. [10_MOBILE_RESPONSIVENESS.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/10_MOBILE_RESPONSIVENESS.md)
11. [11_ACCESSIBILITY_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/11_ACCESSIBILITY_AUDIT.md)
12. [12_PERFORMANCE_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/12_PERFORMANCE_AUDIT.md)
13. [13_ANIMATION_RECOMMENDATIONS.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/13_ANIMATION_RECOMMENDATIONS.md)
14. [14_USER_JOURNEYS.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/14_USER_JOURNEYS.md)
15. [15_ISSUE_TRACKER.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/15_ISSUE_TRACKER.md)
16. [16_DESIGN_SYSTEM_PROPOSAL.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/16_DESIGN_SYSTEM_PROPOSAL.md)
17. [17_REDESIGN_ROADMAP.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/17_REDESIGN_ROADMAP.md)
