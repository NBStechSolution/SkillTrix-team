# SkillTrix — Phase 1: Complete Frontend & Admin UI Page Inventory

**Audit Date:** 2026-12-13  
**Scope Inspected:** `/Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/` and `/Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/`  
**Verification Basis:** Static file discovery across workspace (`74` files, `12,894` lines, `499,070` bytes) + DOM/Navigation inspection across `32` rendered Chromium views (`11` live public, `11` isolated mock student, `10` isolated mock admin).

---

## 1. File Count & Line Summary by Extension

| Extension | File Count | Total Lines | Total Bytes | Directories |
|---|---:|---:|---:|---|
| `.html` | 30 | 4,646 | 242,258 | `frontend/public/` (20), `admin-panel/` (10) |
| `.js` | 34 | 3,492 | 149,432 | `frontend/scripts/` (9), `frontend/components/` (9), `frontend/pages/**` (12), `admin-panel/admin-js/` (4) |
| `.css` | 8 | 4,733 | 107,266 | `frontend/styles/` (7), `admin-panel/admin-styles.css` (1) |
| `.svg` | 1 | 15 | 938 | `frontend/assets/skilltrix-logo.svg` |
| `.json` | 1 | 8 | 176 | `frontend/package.json` (`{"type":"module"}`) |
| **Total** | **74** | **12,894** | **499,070** | Entire UI surface (`edtech-platform/frontend` + `edtech-platform/admin-panel`) |

---

## 2. Complete HTML Page Inventory (`30` Files / `32` UI Modes)

### 2.1 Public, Authentication & Student HTML Pages (`20` files in `frontend/public/`)

| # | HTML File | Lines | Title / Role | Associated Stylesheets | Imported Components / JS Modules | Auth Gate | Connects To |
|---|---|---:|---|---|---|---|---|
| 1 | [index.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/index.html) | 317 | Landing Page (Guest / All) | `tokens.css`, `main.css`, `components.css`, `darkmode.css` | `navbar.js`, `footer.js`, `toast.js`, `darkmode.js`, `icons.js`, `hero-section.js`, `popular-courses.js`, `features-section.js` | Public | `courses.html`, `login.html`, `signup.html`, `dashboard.html`, `live-class.html`, `leaderboard.html`, `verify-certificate.html` |
| 2 | [courses.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/courses.html) | 81 | Course Catalog (Guest / Student) | `tokens.css`, `main.css`, `components.css`, `darkmode.css` | `navbar.js`, `footer.js`, `courses-list.js`, `darkmode.js` (`courses.js`, `course-card.js`, `skeletons.js`) | Public (`auth` optional for enrolled badge & Free enroll) | `checkout.html?courseId=...`, `course-details.html?id=...`, `login.html` |
| 3 | [course-details.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/course-details.html) | 137 | Course Player / Enrolled Workspace (Dual intent: guest Preview redirects to login!) | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `darkmode.js`, `course-player.js`, `api.js`, `course-progress.js`, `player-helpers.js`, `review-card.js` | **`requireAuth()`** (`course-player.js:11`) | `courses.html`, `dashboard.html`, `quiz.html?courseId=...`, `/api/courses/:id/notes-summary` |
| 4 | [login.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/login.html) | 94 | Email/Password + Google Sign In | `tokens.css`, `auth.css`, `components.css`, `darkmode.css` | `darkmode.js`, `auth.js`, `auth-errors.js`, `toast.js` | Public | `index.html`, `signup.html`, `forgot-password.html`, `complete-profile.html`, `dashboard.html`, `../admin-panel/admin-dashboard.html` |
| 5 | [signup.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/signup.html) | 109 | Student Account Registration | `tokens.css`, `auth.css`, `components.css`, `darkmode.css` | `darkmode.js`, `auth.js`, `auth-errors.js`, `toast.js` | Public | `index.html`, `login.html`, `dashboard.html`, `index.html#contact` |
| 6 | [forgot-password.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/forgot-password.html) | 49 | Password Reset Email Request | `tokens.css`, `auth.css`, `components.css`, `darkmode.css` | `darkmode.js`, `auth.js`, `auth-errors.js`, `toast.js` | Public | `login.html` |
| 7 | [complete-profile.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/complete-profile.html) | 59 | Post-Google Phone & WhatsApp Opt-In Onboarding | `tokens.css`, `auth.css`, `components.css`, `darkmode.css` | `darkmode.js`, `auth.js`, `api.js` | Semi-auth (Google session completion) | `dashboard.html`, `login.html` |
| 8 | [dashboard.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/dashboard.html) | 367 | Student Workspace, KPIs, Announcements & AI Tutor | `tokens.css`, `main.css`, `components.css`, `dashboard.css`, `pages.css`, `darkmode.css` | Inline ES module + `api.js`, `darkmode.js`, `icons.js`, `toast.js`, `course-card.js`, Firebase Firestore SDK | **`requireAuth()`** (`dashboard.html:151`) | `courses.html`, `course-details.html`, `live-class.html`, `messages.html`, `leaderboard.html`, `certificate.html`, `my-orders.html`, `profile.html` |
| 9 | [checkout.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/checkout.html) | 306 | Order Summary, Referral Code, Free Enroll / Hold State | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | Inline ES module + `api.js`, `payments.js`, `darkmode.js`, Razorpay checkout (when enabled) | **`requireAuth()`** (`checkout.html:84`) | `courses.html`, `course-details.html?id=...` |
| 10 | [my-orders.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/my-orders.html) | 185 | Student Payment History & GST Invoice Downloads | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | Inline ES module + `api.js`, `darkmode.js`, `toast.js` | **`requireAuth()`** (`my-orders.html:117`) | `dashboard.html`, `/api/payments/:id/invoice` |
| 11 | [quiz.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/quiz.html) | 44 | Multiple-Choice Course Final Assessment | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `darkmode.js`, `quiz-engine.js`, `quiz-card.js`, `api.js` | **`requireAuth()`** (`quiz-engine.js:6`) | `dashboard.html`, `quiz-result.html` |
| 12 | [quiz-result.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/quiz-result.html) | 46 | Assessment Outcome, Circular Score & Cert Trigger | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `darkmode.js`, `quiz-result.js`, `api.js` | **`requireAuth()`** (`quiz-result.js:5`) | `certificate.html`, `dashboard.html` |
| 13 | [certificate.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/certificate.html) | 72 | Earned Certificate Showcase, QR, PDF & LinkedIn Share | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `darkmode.js`, `certificate-view.js`, `certificate-download.js`, `api.js`, `qrcode` CDN | **`requireAuth()`** (`certificate-view.js:5`) | `dashboard.html`, `/api/certificates/:id/download` |
| 14 | [verify-certificate.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/verify-certificate.html) | 61 | Public Employer/Third-Party Certificate ID Lookup | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `navbar.js`, `footer.js`, `darkmode.js`, `certificate-verify.js`, `api.js` | Public | `verify-certificate.html?certId=...`, `index.html` |
| 15 | [leaderboard.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/leaderboard.html) | 76 | Public Student Score & Rank Standings | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `navbar.js`, `footer.js`, `darkmode.js`, `leaderboard.js`, `icons.js` | Public | `courses.html`, `index.html` |
| 16 | [live-class.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/live-class.html) | 483 | Live Collaborative Whiteboard, Socket Chat & Live Polls | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | Inline ES module + Socket.io ESM + Firestore SDK + `api.js`, `darkmode.js`, `toast.js` | **`requireAuth()`** (`live-class.html:108`) | `dashboard.html` |
| 17 | [messages.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/messages.html) | 282 | Real-Time 1:1 Direct Messaging + Presence | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | Inline ES module + `presence.js`, `api.js`, `darkmode.js`, `toast.js` | **`requireAuth()`** (`messages.html:66`) | `dashboard.html` |
| 18 | [profile.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/profile.html) | 398 | Profile Update, Photo URL, Password Change, Referral & Account Deletion | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | Inline ES module + Firebase Auth (`updatePassword`, `reauthenticate*`) + `auth-errors.js`, `modal.js`, `toast.js` | **`requireAuth()`** (`profile.html:146`) | `dashboard.html`, `my-orders.html`, `index.html` |
| 19 | [404.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/404.html) | 49 | Not Found Error Page | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `darkmode.js`, `icons.js` | Public | `index.html`, `courses.html`, `dashboard.html` |
| 20 | [500.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/500.html) | 47 | Server Error Fallback Page | `tokens.css`, `main.css`, `components.css`, `pages.css`, `darkmode.css` | `darkmode.js`, `icons.js` | Public | `index.html`, retry action (`window.location.reload()`) |

### 2.2 Admin Panel HTML Pages (`10` files in `admin-panel/`)

All operational admin pages (rows 2–10) load `tokens.css`, `components.css`, `admin-styles.css`, `darkmode.css`, `darkmode.js`, and `admin-auth.js` (`requireAuth({ requireAdmin: true })`).

| # | HTML File | Lines | Purpose | Scripts | Key UI Widgets / Tables / Forms | Connects To |
|---|---|---:|---|---|---|---|
| 1 | [index.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/index.html) | 14 | Entry Redirect Shell | Inline redirect / `meta refresh` | Immediate redirect to `admin-dashboard.html` (which bounces non-admin guests to `../frontend/public/login.html`) | `admin-dashboard.html` |
| 2 | [admin-dashboard.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-dashboard.html) | 211 | KPI Overview, Pending Certificate Table & Broadcast Announcements | Inline ES module + `admin-auth.js`, `darkmode.js` | 4 stat cards (Revenue, Students, Certificates, Courses), Approval Queue table, Post Announcement form | `manage-courses.html`, `certificates.html`, `students.html`, etc. |
| 3 | [manage-courses.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/manage-courses.html) | 147 | Course Catalog Table, Draft/Publish Toggle, Edit & Delete | Inline ES module + `admin-auth.js`, `darkmode.js` | `+ Create New Course` CTA, 6-column table (`Course Title`, `Category`, `Price`, `Enrolled`, `Status`, `Actions`), `showConfirmModal` | `add-course.html`, `add-course.html?edit=<id>` |
| 4 | [add-course.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/add-course.html) | 160 | Monolithic Course Creation & `?edit=<id>` Curriculum/Quiz Editor | `add-course.js`, `admin-auth.js`, `darkmode.js` | Course Basics card, Dynamic Lessons builder list (`#lessons-builder-list`), Dynamic Quiz Question builder (`#quiz-questions-builder-list`), Publish/Update button | `manage-courses.html` |
| 5 | [assignments.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/assignments.html) | 252 | Assignment Authoring, Submissions Grading Queue & Published Tasks | Inline ES module + `admin-auth.js`, `darkmode.js` | Create Course Assignment form, Student Submissions table with inline grade input/button, Published Assignments table | Course assignments API |
| 6 | [students.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/students.html) | 78 | Student Directory & Debounced Search | `student-manager.js`, `admin-auth.js`, `darkmode.js` | `#student-search-input`, 6-column table (`Student ID`, `Full Name`, `Email`, `Enrolled Courses`, `Join Date`, `Rank`) | Sidebar links |
| 7 | [certificates.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/certificates.html) | 77 | Certificate Queue Approval (`Approve & Unlock`) & Admin PDF Download | `certificate-unlock.js`, `admin-auth.js`, `darkmode.js` | 6-column certificates table (`Certificate ID`, `Student`, `Course`, `Date`, `Score/Rank`, `Actions`) | Sidebar links |
| 8 | [payments.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/payments.html) | 140 | Payment Ledger & Refund Trigger | Inline ES module + `admin-auth.js`, `darkmode.js` | 7-column payments table (`Transaction ID`, `Student`, `Course`, `Amount`, `Date`, `Status`, `Actions`) + Refund confirmation modal | Sidebar links |
| 9 | [reviews.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/reviews.html) | 139 | Course Review Moderation Table | Inline ES module + `admin-auth.js`, `darkmode.js` | 6-column reviews table (`Date`, `Student`, `Course`, `Rating`, `Comment`, `Actions` Delete button) | Sidebar links |
| 10 | [support.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/support.html) | 166 | Contact Form Leads (`Mark Resolved`) & Newsletter Subscribers | Inline ES module + `admin-auth.js`, `darkmode.js` | Contact Inquiries table, Newsletter Subscribers table | Sidebar links |

> **Dual-mode pages (`32` views inspected across `30` HTML files):** `course-details.html` (inspected as guest redirect + enrolled player) and `add-course.html` (inspected as empty create mode + `?edit=course_1` populated mode). **Unbuilt Admin Navigation Note:** Sidebar item `Host Live Class` links directly to `../frontend/public/live-class.html?room=general` rather than a dedicated page in `admin-panel/`.

---

## 3. CSS Architecture Inventory (`8` Stylesheets, `4,733` Lines, `107,266` Bytes)

| Stylesheet | Lines | Bytes | Responsibility | Architectural Observations |
|---|---:|---:|---|---|
| [tokens.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/tokens.css) | 81 | 2,315 | Brand palette, radii, shadows, spacing & dark variables (`:root` + `body.dark-mode`) | Good single source intent, but dark-mode link/pill contrast variables are overridden or fail AA (`#6366f1`, faded green pills on `#0F172A`–`#1E293B`). |
| [main.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/main.css) | 1,017 | 20,258 | Landing page layout, navbar, hero, stats, `.section-header`, `.courses-grid`, catalog filters, footer, global `@media (max-width: 1024px/768px)` | Contains `.section-header` flex rule causing `.center` header layout breakage; lines `13` & `23` apply `overflow-x: hidden` on `html`/`body` (masking `320px` clipping). |
| [components.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/components.css) | 333 | 6,771 | Buttons (`.btn-primary`, `.btn-secondary`), `.stx-pill-*` badges, empty states, skeletons, navbar/footer component rules | `.stx-pill-success`, `.stx-pill-danger`, `.stx-pill-warn`, and `.stx-pill-brand` rely on pastel backgrounds/text lacking `4.5:1` contrast in light & dark themes. |
| [pages.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/pages.css) | 2,133 | 54,014 | Course player, Pomodoro, notes, assignments, quiz, quiz result, certificate, orders, AI widget (`.ai-btn`), messages (`.msg-layout`), live class (`.live-layout`), profile, 404/500 | Over half of total frontend CSS (`50.3%` of bytes!) resides in one unsplit mega-stylesheet. Contains `display:flex` `.contacts-header` without `gap` (`line 1010`), `.ai-btn` fixed overlay (`line 555`). |
| [auth.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/auth.css) | 361 | 7,573 | `.auth-split-shell` (`login`, `signup`, `complete-profile`) and legacy `.auth-card-centered` (`forgot-password`) | Maintains two conflicting auth page geometries (split two-column card vs centered narrow box + top navbar). |
| [dashboard.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/dashboard.css) | 66 | 1,664 | Student dashboard sidebar, mobile horizontal pill strip (`overflow-x: auto` at line `47`), main area & notification dropdown | Minimal `66`-line override file; turns vertical sidebar links into horizontally clipped scrollable pills on mobile. |
| [darkmode.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/darkmode.css) | 16 | 334 | Supplemental dark-mode rules (`body.dark-mode .dark-mode-toggle`, minor helpers) | Nearly empty; real dark theme rules are scattered inconsistently inside `tokens.css`, `main.css`, `pages.css`, and `admin-styles.css`. |
| [admin-styles.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-styles.css) | 726 | 14,337 | Dark navy admin sidebar (`.admin-sidebar`), white logo badge (`.admin-logo-badge`), KPI cards, table cards (`.table-card`), responsive admin drawer | `.admin-logo-badge` (`lines 47–67`) crowds `"ADMIN"` into the border; mobile `@media` keeps `.table-card` clipping wide columns horizontally. |

---

## 4. Reusable Components, Page Modules & Client Scripts (`34` `.js` + `1` `.svg`)

### 4.1 Reusable UI Components (`frontend/components/`, `9` files)

| Component | Lines | Exports / Responsibility | Consumers | Findings |
|---|---:|---|---|---|
| [navbar.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/navbar.js) | 105 | Renders shared `<nav>` header (`.navbar`), mobile hamburger drawer, Escape close, auth-aware CTA (`Dashboard`/`Log In`) | `index.html`, `courses.html`, `leaderboard.html`, `verify-certificate.html` | Omitted from `dashboard`, `profile`, `messages`, `course-details`, `my-orders`, `quiz`, `certificate`, creating abrupt navigation fragmentation for logged-in learners. |
| [footer.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/footer.js) | 35 | Shared `.footer` sitemap & copyright | Same 4 public pages as `navbar.js` | Footer links measure `17px` tall on mobile (`smallTargets375`), below `44x44` touch comfort. |
| [course-card.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/course-card.js) | 109 | Renders `.course-card`, artwork thumbnail / custom `thumbnailUrl`, category pill, star rating, student count, `Enroll Free`/`Enroll Now`/`Continue Learning`/`Preview` CTA | `courses.js`, `dashboard.html` | Unclamped `<p>` breaks uniform heights when descriptions exceed 2 lines; `Enroll`/`Preview` goes to `course-details.html` which guest-bounces to `login.html`; zero-review courses render hardcoded `4.9`/`5.0` ratings. |
| [icons.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/icons.js) | 70 | Hydrates `[data-stx-icon]` SVGs (`18` UI icons), `getRankMedalSvg()`, `getCourseArtworkSvg()` | Multiple pages (`index`, `dashboard`, `404`, `500`, `leaderboard`, `course-card`) | `getCourseArtworkSvg` only varies across `"data"/"ai"`, `"design"`, and default `</>` code brackets (hence Web, Mobile, Python-in-Web, C, Java, Office all look nearly identical). |
| [modal.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/modal.js) | 159 | Custom accessible `showConfirmModal` / alert dialog (`role="dialog"`, `aria-modal="true"`, Escape & focus restore) | `admin-auth.js`, `manage-courses.html`, `payments.html`, `profile.html` | Clean accessible pattern replacing `window.confirm()`; needs visible focus ring contrast audit in dark mode. |
| [toast.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/toast.js) | 182 | `showToast()`, `flashToast()` (`sessionStorage`), auto-dismiss notification stack | Platform-wide (`api`, `auth`, `checkout`, `admin`) | Well-engineered (`textContent`, ARIA close button, cross-navigation flash). |
| [skeletons.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/skeletons.js) | 24 | `renderCourseSkeletons()` shimmering placeholder cards | `courses.js` | Only implemented for course cards; tables, dashboard KPIs, quiz, messages, and notifications still use plain text `"Loading..."` strings. |
| [quiz-card.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/quiz-card.js) | 31 | Single MCQ option list block | `quiz-engine.js` | Good clarity; lacks keyboard number-key (`1-4`) shortcut hints or question review highlight states. |
| [review-card.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/review-card.js) | 21 | Single student course review card with avatar initial & star display | `course-player.js` | Static stars; lacks verified-completion badge, helpfulness/date stamp, or pagination. |

### 4.2 Feature & Shared Scripts (`frontend/pages/**`, `frontend/scripts/**`, `admin-panel/admin-js/**`, `25` files)

- **Landing (`frontend/pages/home/`):** `hero-section.js` (41 lines — hydrates `#hero-stat-courses` & `#hero-stat-students` from `/api/courses` & `/api/leaderboard`, causing `50+/10k+` -> `11+/3+` flash), `popular-courses.js` (6 lines — renders **all** courses onto landing page!), `features-section.js` (31 lines — wires `#contact-form`).
- **Learning & Assessments (`frontend/pages/courses/`, `quiz/`, `certificates/`):**
  - `course-player.js` (704 lines — largest JS file; calls `requireAuth()` line `11`, renders video player + progress resume + Pomodoro + notes + assignments + reviews; contains **duplicated `loadAssignments()` block** accidentally pasted inside `reviewForm` submit try-block at lines `619–694`!).
  - `player-helpers.js` (113 lines — formatting, keyboard Space/Arrow shortcuts, playback speed `1.0x–2.0x`), `course-progress.js` (29 lines), `courses-list.js` (47 lines).
  - `quiz-engine.js` (126 lines), `quiz-result.js` (92 lines), `certificate-view.js` (129 lines), `certificate-verify.js` (46 lines), `certificate-download.js` (6 lines).
- **Platform Client Infrastructure (`frontend/scripts/`):** `api.js` (187 lines — Firebase ESM SDK imported eagerly from `gstatic.com` + token caching + `requireAuth`), `auth.js` (261 lines — email/Google/signup/forgot/complete-profile handlers), `auth-errors.js` (32 lines), `config.js` (28 lines), `courses.js` (78 lines), `darkmode.js` (43 lines), `leaderboard.js` (62 lines), `payments.js` (26 lines), `presence.js` (64 lines — Socket.io ESM client from `cdn.socket.io`).
- **Admin Controllers (`admin-panel/admin-js/`):** `admin-auth.js` (105 lines — mobile drawer + Focus restore + Esc + auth guard), `add-course.js` (366 lines — monolithic course + lesson + quiz form serialization & edit hydrator using `DEFAULT_SAMPLE_VIDEO = BigBuckBunny.mp4`), `certificate-unlock.js` (80 lines), `student-manager.js` (54 lines — renders Admin accounts cleanly alongside students without role filter).
- **Brand SVG Asset (`frontend/assets/skilltrix-logo.svg`):** 15 lines (`938` bytes) — Rounded indigo-cyan gradient square (`40x40` viewBox `0 0 64 64`) housing white graduation cap + code chevrons. No wordmark lockup in SVG itself (wordmark is styled HTML `<span>Skill<span>Trix</span></span>` next to `<img>`).

---

## 5. High-Level UI Navigation Graph

```mermaid
flowchart LR
  INDEX["index.html (Public Home)"] --> COURSES["courses.html (Catalog)"]
  INDEX --> LOGIN["login.html"]
  INDEX --> SIGNUP["signup.html"]
  INDEX --> LB["leaderboard.html"]
  INDEX --> VERIFY["verify-certificate.html"]
  INDEX --> DASH["dashboard.html (Auth Required)"]

  LOGIN -->|Forgot| FORGOT["forgot-password.html"]
  LOGIN -->|New Google User| COMP["complete-profile.html"]
  LOGIN -->|Student Token| DASH
  LOGIN -->|Admin Token| ADMIN_DASH["admin-dashboard.html"]
  SIGNUP --> DASH

  COURSES -->|Guest clicks Preview| DETAILS["course-details.html"]
  DETAILS -. "BROKEN P0: requireAuth() bounces guest" .-> LOGIN
  COURSES -->|Paid Enroll| CHECKOUT["checkout.html (On Hold UI)"]
  COURSES -->|Enrolled / Free Enroll| DETAILS

  DASH --> DETAILS
  DASH --> LIVE["live-class.html"]
  DASH --> MSG["messages.html"]
  DASH --> ORDERS["my-orders.html"]
  DASH --> PROFILE["profile.html"]
  DASH --> CERT["certificate.html"]

  DETAILS --> QUIZ["quiz.html"]
  QUIZ --> RESULT["quiz-result.html"]
  RESULT --> CERT

  ADMIN_DASH --> AD_COURSES["manage-courses.html"]
  AD_COURSES --> AD_ADD["add-course.html (?edit=id)"]
  ADMIN_DASH --> AD_ASSN["assignments.html"]
  ADMIN_DASH --> AD_STU["students.html"]
  ADMIN_DASH --> AD_CERT["certificates.html"]
  ADMIN_DASH --> AD_PAY["payments.html"]
  ADMIN_DASH --> AD_REV["reviews.html"]
  ADMIN_DASH --> AD_SUP["support.html"]
  ADMIN_DASH --> LIVE
```

---

## 6. Interactive Modals, Widgets, Tables & Inline Forms Summary

- **Modals:** Shared accessible `showConfirmModal` (logout? No, delete course, delete account, refund, revoke) + Landing Hero Video Modal (`#demo-video-modal` using external `BigBuckBunny.mp4`) + Certificate/Notifications dropdown overlays + Live Class Poll modal (`admin` only). Missing confirmation dialogs for quiz submit or unsaved form navigation (`add-course.html`, `profile.html`).
- **Floating & Embedded Widgets:** AI Tutor Chat Widget (`dashboard.html:99`), Notifications Bell Dropdown (`dashboard.html:18`), Live Quiz Progress Ring (`quiz-result.html`), QRCodeJS SVG/Canvas Render (`certificate.html`), Course Player Focus Pomodoro (`course-details.html:68`), Whiteboard Canvas + Polls (`live-class.html`).
- **Tables:** `8` operational data tables (`7` inside `admin-panel/` + `1` student table inside `my-orders.html`), ALL currently lacking responsive card reflow at `375px` and client/server pagination.
- **Standalone / Inline Forms:** Contact Us (`index.html`), Newsletter (`index.html`), Auth (`login`, `signup`, `forgot-password`, `complete-profile`), Profile & Password Update (`profile.html`), Referral Checkout Apply (`checkout.html`), Notes / Assignments / Reviews (`course-details.html`), Announcement Broadcast (`admin-dashboard.html`), Course & Quiz Builder (`add-course.html`), Assignment Publisher & Grader (`assignments.html`), Verify Cert Search (`verify-certificate.html`).
