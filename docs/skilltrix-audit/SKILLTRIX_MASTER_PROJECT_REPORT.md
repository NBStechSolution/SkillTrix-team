# SkillTrix — Consolidated 360-Degree Master Audit & Architecture Report

> **Audit Scope & Verification Policy:** Conducted purely via read-only codebase inspection, static verification (`node --check` + HTML/JS reference verification), and isolated backend tests (`node --test` against in-memory `mockStore.js`). No source files, schemas, or live services were modified; live Firebase Auth/Firestore, live Razorpay Checkout, live Gemini AI, and live Chrome browser rendering were **not** executed (`DevToolsActivePort` missing). No secrets or credential values are exposed.

---

## 1. Executive Project Understanding

- **Simple English:** SkillTrix is a full-stack online education platform where students browse and purchase courses via Razorpay, watch recorded video lessons with progress tracking and notes, join live interactive whiteboard classes with polls and chat, pass server-graded final quizzes to earn rank badges (`Bronze` through `Platinum`) and leaderboard points, and download QR-verifiable PDF completion certificates. Administrators manage courses, students, payments, reviews, announcements, and certificate approvals in a dedicated Admin Panel.
- **Technical Summary:** Multi-page Vanilla HTML5/CSS3/ES-Module frontend (`edtech-platform/frontend/`, `edtech-platform/admin-panel/`) paired with a Node.js + Express (`4.22.3`) + Socket.io (`4.8.4`) backend (`edtech-platform/backend/server.js`), Firebase Authentication, Cloud Firestore (`firebase-admin@12.7.0`), Razorpay (`2.9.8`), PDFKit (`0.15.2`), and QRCode (`1.5.4`).
- **Development Stage:** Late Alpha / Feature-Complete Prototype Codebase (~**72%** planned scope implemented, **76%** MVP coded, **49%** production-ready, **38%** commercial-ready, **60%** overall weighted). Core student and admin code paths exist and backend mock integration tests pass (`6/6`), but production security hardening (`CORS`, `firestore.rules`, rate limits), mobile responsiveness on key pages, multi-module authoring, cloud media storage, and live cloud/browser verification remain incomplete.
- **Business Model:** B2C INR per-course sales + **18% GST** + peer/promo referral discount (**₹100** off). Subscriptions, multi-course cart, GST invoices, refunds, and instructor revenue-sharing are not yet built.

---

## 2. Codebase & Technology Stack Summary

### 2.1 Repository Footprint (Excluding `node_modules`, `.git`, `package-lock.json`, Generated Artifacts, Audit Docs)
- **Total Source Files:** **115 files** | **Total Lines:** **10,619** (**9,423** non-empty)
  - `.js`: 75 files / 5,862 lines (5,146 non-empty)
  - `.html`: 25 files / 3,499 lines (3,238 non-empty)
  - `.css`: 3 files / 689 lines (590 non-empty)
  - `.md`: 6 files / 353 lines (271 non-empty)
  - `.json`/`.gitignore`/`.example`/`.env`: 6 files / 216 lines (178 non-empty)

### 2.2 Folder Architecture & Entry Points
- **Entry Points:** `edtech-platform/backend/server.js` (canonical Express + Socket.io + static server, PORT `5000`), `edtech-platform/server.js` (delegates to `./backend/server`), `edtech-platform/simple-server.js` (static HTTP fallback, PORT `3000`), `frontend/public/index.html`, `admin-panel/index.html`.
- **Layers:** `backend/{config,middleware,routes,controllers,services,tests}`, `database/{students,courses,quizzes,payments,certificates,reviews}`, `utils/`, `frontend/{components,pages,public,scripts,styles}`, `admin-panel/{admin-js,*.html}`.
- **Environment Variable Names (Values Omitted):**
  - `.env.example`: `PORT`, `NODE_ENV`, `FRONTEND_URL`, `CORS_ORIGINS`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `ALLOW_DEMO_PAYMENTS`, `GEMINI_API_KEY`.
  - `edtech-platform/backend/.env` (loaded by `server.js:2`): `PORT`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (missing Razorpay, `FRONTEND_URL`, `CORS_ORIGINS`, `GEMINI_API_KEY`).
  - `edtech-platform/.env`: Orphan placeholder `.env` file (unused).

### 2.3 Technology Stack Audit (Note on Supabase / PostgreSQL)
- **Planned vs. Actual:** The codebase **does NOT use Supabase, PostgreSQL, or Supabase Auth**. It actually uses **Firebase Authentication** + **Cloud Firestore (NoSQL)** + **Firebase Admin SDK** (`12.7.0`) + **Firebase Web SDK** (`10.9.0` CDN).
- **Backend Libraries (`backend/package.json`):** `express@4.22.3`, `socket.io@4.8.4`, `firebase-admin@12.7.0`, `razorpay@2.9.8`, `pdfkit@0.15.2`, `qrcode@1.5.4`, `cors@2.8.6`, `dotenv@16.6.1`, `express-async-handler@1.2.0` (unused), `nodemon@3.1.14` (dev).
- **Verdict:** Retain the current stack through MVP launch (1k–10k users). Do not rewrite frameworks; fix security/storage/query bottlenecks instead.
- **Technical Debt & Dead Code:** `utils/createQR.js` (unused duplicate of `services/qrGenerator.js`), `backend/config/database.js` (unused wrapper), `express-async-handler` (unused dependency), `utils/calculateRank.js:10-14` references missing `*-badge.png` files, duplicated inline `<style>` / `<nav>` / `<aside>` across 20+ HTML pages, 25+ native `alert()`/`confirm()`/`prompt()` calls, external `ibb.co` logo URL, and host `PATH` shadowing `node`/`npm` with an Antigravity Electron wrapper (`/Users/kotanaveen/Documents/virtual company/bin`).

---

## 3. Frontend, UI/UX & Backend Architecture

### 3.1 Frontend Pages (17 Student/Public + 8 Admin)
- **Public & Auth:** `index.html` (hero, demo modal, catalog, features, testimonials, contact, newsletter), `courses.html` (search + category filter), `login.html`, `signup.html`, `forgot-password.html` (Firebase reset email), `complete-profile.html` (phone & referral sync), `verify-certificate.html` (public QR/ID lookup).
- **Protected Student Views (`requireAuth()` in `api.js:121`):** `dashboard.html` (stats, progress cards, Firestore announcements, AI tutor), `course-details.html` (HTML5 video player, curriculum, progress, cloud notes, `.txt` export, Pomodoro, reviews), `checkout.html` (Razorpay modal / demo confirm + server referral check), `quiz.html` (multi-question engine), `quiz-result.html` (score/rank + certificate request), `certificate.html` (QR preview, PDF download, LinkedIn share), `profile.html` (stats, referral code, settings, password), `leaderboard.html` (top 20 + online dots), `live-class.html` (room whiteboard, polls, chat), `messages.html` (authenticated DMs + contacts).
- **Protected Admin Views (`requireAdminSession()` in `admin-auth.js:3`):** `index.html`, `admin-dashboard.html`, `manage-courses.html`, `add-course.html`, `students.html`, `payments.html`, `certificates.html`, `reviews.html`.
- **UI/UX Defects Found:**
  1. `live-class.html:12-17` & `messages.html:11-26` use fixed `350px`/`320px` sidebars with zero `@media` rules -> broken on mobile (`<768px`).
  2. `admin-panel/*.html` lack responsive sidebar drawers/table wrappers, and `mix-blend-mode: multiply` hides dark logo strokes against `#0F172A` in light mode (`admin-dashboard.html:32`).
  3. `main.css:536` hides `.nav-links` `<=768px` with no mobile hamburger menu.
  4. `profile.html:46` hardcodes 3-column `.stats-grid` with no mobile collapse; `signup.html:223` ToS link is `javascript:void(0);`.
  5. Missing `404.html`, `500.html`, and student payment history UI (`GET /api/payments/my` unused).

### 3.2 Complete Backend & API Map (45 REST Endpoints + Socket.io)
- **Auth (`/api/auth`):** `POST /register` (token-verified), `GET /profile`, `PUT /profile`, `GET /referral/:code`.
- **Courses (`/api/courses`):** `GET /`, `GET /:id`, `GET|PUT /:id/progress`, `GET|PUT /:id/notes`, `POST /` (admin), `PUT /:id` (admin), `DELETE /:id` (admin). *(Gap: `includeDrafts=true` on `GET /` lacks admin guard).*
- **Quizzes (`/api/quizzes`):** `GET /:courseId/questions` (strips `correctIndex`), `PUT /:courseId` (admin), `POST /submit` (server-graded; updates `quizResults`, `students`, `leaderboard`), `GET /:courseId`.
- **Payments (`/api/payments`):** `GET /config`, `POST /create-order` (authoritative price + 18% GST - ₹100 referral), `POST /verify` (timing-safe HMAC + enroll), `GET /my` (unused), `GET /` (admin). *(Gap: missing Razorpay webhook).*
- **Certificates (`/api/certificates`):** `GET /my`, `GET /` (admin), `POST /request` (checks enrollment & pass >=40%), `POST /:certificateId/unlock` (admin PDF+QR gen), `GET /:certificateId/download`, `GET /verify/:certificateId` (public).
- **Students/Reviews/Admin/Messages/Public:**
  - `/api/students`: `GET /dashboard`, `GET /contacts`, `GET /` (admin).
  - `/api/reviews`: `GET /course/:courseId`, `POST /`, `GET /` (admin), `DELETE /:id` (admin).
  - `/api/admin`: `GET /stats`, `POST /announcements`.
  - `/api/messages`: `GET /:peerId`, `POST /:peerId`.
  - `/api`: `GET /health`, `GET /leaderboard`, `GET /public/stats`, `POST /contact`, `POST /newsletter`, `POST /ai/chat`.
- **Socket.io (`socketHandler.js`):** Firebase token handshake (`io.use`), deduplicated presence, room-scoped `join_class`/`draw_line`/`clear_board` (admin)/`launch_poll` (admin)/`close_poll` (admin)/`vote_poll` (1 vote/UID)/`live_chat_message`, and targeted `private_message` (sender + recipient sockets only).

---

## 4. Database Schema & Relationships (Cloud Firestore)

```mermaid
erDiagram
    STUDENTS ||--o{ STUDENT_PROGRESS : tracks
    STUDENTS ||--o{ STUDENT_NOTES : writes
    STUDENTS ||--o{ QUIZ_RESULTS : submits
    STUDENTS ||--o| LEADERBOARD : ranks_on
    STUDENTS ||--o{ PAYMENT_ORDERS : initiates
    STUDENTS ||--o{ PAYMENTS : completes
    STUDENTS ||--o{ CERTIFICATES : earns
    STUDENTS ||--o{ REVIEWS : authors
    STUDENTS ||--o{ DIRECT_MESSAGES : exchanges
    COURSES ||--o{ STUDENT_PROGRESS : has
    COURSES ||--|| QUIZZES : uses
    COURSES ||--o{ PAYMENTS : billed_for
    COURSES ||--o{ CERTIFICATES : certifies
    COURSES ||--o{ REVIEWS : receives
```

- **18 Collections Referenced in Code:** `students`, `counters`, `courses`, `student_progress`, `student_notes`, `quizzes`, `quizResults`, `leaderboard`, `paymentOrders`, `payments`, `certificates`, `reviews`, `directMessages`, `live_chat`, `announcements`, `contacts`, `newsletter`, `settings` (+ legacy `'users'` fallback read in `adminMiddleware.js:20`).
- **Database Gaps:** No `firestore.rules` or `firestore.indexes.json` in repo (client `live-class.html:157` requires `roomId ASC, timestamp ASC` composite index); full-collection reads in `getAdminStats`, `getPlatformStats`, `getTopLeaderboard`, `getAllStudents`, `getAllCourses`; no pagination; local disk certificate PDFs instead of Firebase Storage (`certificateGenerator.js:6`).

---

## 5. Roles, Feature Status & Workflow Summary

- **Roles Implemented:** `Guest`, `Student`, `Admin`/`SuperAdmin` (currently identical). **Missing:** `Instructor` (currently merged into Admin), `Support Staff`, `Content Manager`, `Organization Manager`.
- **Feature Status Breakdown (100 Audited Items across Auth, Student, Instructor, Admin, Payments, Real-Time, Advanced):**
  - ✅ **Completed & Verified (Mock-tested):** 8 (Notes, Quizzes, Certificates, Course Reviews, Payment Verification logic, Certificate Management, Leaderboard API, Certificate Verification)
  - 🟡 **Implemented but Unverified Live:** 22 (Registration, Login, Logout, Google Login, Forgot/Reset Password, Session Mgmt, Student Dashboard, Course Discovery/Enrollment/My Courses, Checkout/Gateway, Admin Dashboard/Students/Courses/Payments/Notifications, Live Chat/Polls/Notifications/Presence/Announcements)
  - 🟠 **Partially Implemented:** 21 (Video Lessons, PDF Materials, Learning History, Doubt Clarification, Instructor Course/Module/Lesson/Quiz/Student Mgmt, User/Coupon/Reports/Support Mgmt, Free Courses, Razorpay Webhooks, Transaction History, AI Tutor, Gamification, Badges)
  - 🔴 **Broken:** 4 (Profile management mobile grid/re-auth, Learning progress video seek before `loadedmetadata`, Live class mobile/touch/canvas-resize/index, Direct messaging mobile layout)
  - ⚪ **Not Implemented:** 35 (Email/OTP verification, Account deletion, Bookmarks, Assignments, Exams, Attendance, Wishlist, Forums, Instructor registration/approval/dashboard/uploads/assignments/earnings, Course/Category/Settings/Audit logs, Cart/Invoices/Refunds/Subscriptions/Payouts, Discussion rooms, Streaks, Skill assessments, Multi-language)
  - 🔵 **Future Enhancement:** 10 (AI doubt/paths/recommendations/quiz-gen, Resume, Mock interviews, Coding playground, Internships, Jobs)

### Critical End-to-End Flow
```mermaid
flowchart LR
    A[Signup/Google] --> B[POST /api/auth/register]
    B --> C[Checkout -> Razorpay Verify]
    C --> D[Enroll + Course Player]
    D --> E[Quiz Submit -> Server Grade]
    E --> F[Cert Request -> Admin Unlock]
    F --> G[PDF + QR -> Verify Publicly]
```

---

## 6. Security, Performance, Testing & Top Issues

### 6.1 Testing Verification Summary
- `find edtech-platform -name "*.js" -not -path "*/node_modules/*" -exec /usr/local/bin/node --check {} +`: **PASS (0 syntax errors across 75 JS files)**.
- Static HTML/JS relative asset & import check: **PASS**.
- `/usr/local/bin/node --test edtech-platform/backend/tests/*.test.js`: **PASS (6/6 tests)** covering `calculateRank`, `paymentService` GST/HMAC, `gradeQuizSubmission`, `verifyToken`/`verifyAdmin`, `socketHandler` auth/rooms/polls/DMs, and full mocked HTTP API flow (`mockStore.js`).
- **Not Verified at Runtime:** Live Firebase Auth/Firestore, live Razorpay Checkout, live Gemini API, live Chrome rendering.

### 6.2 Top P0 / P1 Issues
- **`ISS-001` (P0):** CORS origin check unconditionally passes all origins (`backend/server.js:24`).
- **`ISS-002` (P0):** Missing `firestore.rules` & `firestore.indexes.json` (`live-class.html:157` composite index needed).
- **`ISS-003` (P0):** Razorpay live/test keys and `ALLOW_DEMO_PAYMENTS` absent in `backend/.env` (`503` on live checkout).
- **`ISS-004` (P1):** Mobile layout broken on `live-class.html:12-17` & `messages.html:11-26` (fixed sidebars, zero `@media`).
- **`ISS-005` (P1):** `course-player.js:91-92` seeks `videoEl.currentTime` before `loadedmetadata`.
- **`ISS-006` (P1):** `live-class.html` whiteboard missing touch listeners & clears strokes on window resize.
- **`ISS-007` (P1):** `admin-panel/*.html` lacks mobile layout/table wrappers; dark sidebar logo uses `mix-blend-mode:multiply`.
- **`ISS-008` (P1):** `main.css:536` hides mobile nav links with no hamburger toggle.
- **`ISS-009` (P1):** `add-course.html`/`add-course.js` limited to 1 lesson and 1 quiz question; edit overwrites existing modules.
- **`ISS-010` (P1):** Certificate PDFs stored on ephemeral local disk (`certificates/generated/`) instead of Firebase Storage.
- **`ISS-011`–`ISS-020` (P1–P3):** `seedAttempted` lock bug (`seedData.js:229`), unauthenticated `?includeDrafts=true` (`courseController.js:23`), missing `helmet`/rate-limit/`zod`, full-collection scans, single-process Socket Maps, host `PATH` Electron wrapper, missing `instructor` role & `my-orders` UI, missing `*-badge.png` assets, `profile.html` mobile grid/password re-auth, native `alert()`s.

### 6.3 Performance & Scaling Summary
- **100–1k users:** Single Render Node + Firestore + 5-min stats/catalog cache + Firebase Storage PDFs (~₹600–₹1,500/mo unverified estimate).
- **10k users:** Add Firestore pagination, atomic stat counters, HLS video CDN (`Cloudflare Stream`/`Mux`), room-scoped presence (~₹3.5k–₹9k/mo estimate).
- **100k–1M users:** Multi-instance Node + `@socket.io/redis-adapter`, BullMQ workers, Typesense/Algolia search, relational PostgreSQL billing ledger, multi-CDN (~₹20k–₹6L+/mo estimate).

---

## 7. Recommended Target Architecture & Development Roadmap

```mermaid
flowchart TB
    Client[Browser ESM App + Admin + Instructor] --> CF[Cloudflare WAF / CDN]
    CF --> API[Express + Socket.io + Redis Adapter]
    API --> FB[(Firebase Auth, Firestore & Storage)]
    API --> RP[Razorpay + Webhooks]
    API --> Video[HLS Video CDN]
    API --> Mail[Email Service SES/Resend]
```

- **Stabilization & MVP (30-Day Plan, ~130–150h @ 6h/day):** Fix `ISS-001`..`ISS-013`, deploy `firestore.rules` + `firestore.indexes.json`, build dynamic multi-module/quiz UI, move PDFs to Firebase Storage, add Razorpay webhook + live test-mode verification, run Playwright E2E + live Chrome QA, deploy to Render + Cloudflare/Vercel with GitHub Actions CI.
- **Commercial Beta (60-Day Plan, ~260–280h):** Add `instructor` RBAC + `/instructor-panel/`, assignments & grading, student `my-orders` + GST PDF invoices + refunds, transactional email notifications, DB-backed coupons & support inbox.
- **Scale & Differentiation (90-Day Plan, ~390–430h):** HLS adaptive video streaming, Redis Socket.io clustering, AI course-context doubt tutor & streaks/badges, subscription tiers & load testing.

---

## 8. Unresolved Product Decisions
1. Commit long-term to Firebase vs. migrate relational billing/payouts to Supabase/PostgreSQL?
2. External Instructor marketplace (revenue share) vs. internal staff-authored catalog?
3. Course pricing GST-exclusive (`+18%` added at checkout, current code) vs. GST-inclusive?
4. Whether to enforce 100% lesson completion before quiz/certificate and whether certificates stay admin-gated or auto-unlock?
5. Single-host Render deployment vs. split Vercel frontend + Render backend?
