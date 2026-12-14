# 01 — Project Overview & Product Understanding (Phase 1)

## 1. Executive Summary (Plain & Technical)

**Simple English:** SkillTrix is an online learning platform where students can discover and purchase technical courses (using Razorpay), watch video lessons with progress tracking and note-taking, attend real-time live whiteboard classes with live polls and chat, take final multiple-choice quizzes, earn rank badges (`Bronze` to `Platinum`), climb a global leaderboard, and download official completion certificates secured with a scannable QR code. Administrators have a separate management portal to create courses, review enrollments/payments, moderate reviews, post announcements, and approve/unlock student certificates.

**Technical Summary:** SkillTrix is a multi-page full-stack web application located under `edtech-platform/`, built with a Vanilla HTML5/CSS3/ES-Module JavaScript frontend (`edtech-platform/frontend/`), a static HTML/ES-Module admin panel (`edtech-platform/admin-panel/`), a Node.js + Express + Socket.io monolith backend (`edtech-platform/backend/server.js`), Firebase Authentication & Cloud Firestore (`edtech-platform/backend/config/firebase.js`), Razorpay order/signature verification (`edtech-platform/backend/services/paymentService.js`), and server-side PDF/QR generation (`pdfkit` + `qrcode` in `edtech-platform/backend/services/certificateGenerator.js`).

---

## 2. Core Questions & Evidence-Based Answers

### 2.1 What Problem Does SkillTrix Solve?
1. **Fragmented Online Learning & Verification:** Combines course delivery, assessments, peer/instructor interaction, and cryptographically/QR-verifiable credentialing in a single portal.
2. **Credential Trustworthiness:** Rather than issuing unverified static image certificates, SkillTrix requires passing a server-graded quiz (`>= 40%`), enforces an explicit admin unlock workflow (`pending_approval` -> `unlocked`), embeds a QR code pointing to `verify-certificate.html?id=<CERT_ID>`, and exposes a public verification endpoint (`GET /api/certificates/verify/:certificateId`).
3. **Interactive Cohort Engagement:** Bridges self-paced recorded courses (`course-details.html`) with synchronous live whiteboard/poll/chat sessions (`live-class.html`), student-to-student/instructor messaging (`messages.html`), and gamified ranking (`leaderboard.html`).

### 2.2 Primary Purpose & Type of EdTech Platform
- **Platform Type:** Hybrid **MOOC / Cohort-Based LMS (Learning Management System)** similar in consumer positioning to Udemy/Coursera (self-paced paid courses + reviews + certificates) blended with live classroom collaboration tools (interactive whiteboard, live polls, direct chat) seen in Unacademy/upGrad.
- **Primary Purpose:** End-to-end commercial course monetization, student assessment, real-time interactive teaching, and verifiable skill certification.

### 2.3 Target Users
Based on `README.md`, `edtech-platform/Project_Report.md`, `edtech-platform/backend/middleware/adminMiddleware.js`, and all HTML views:
1. **Students / Learners (Implemented):** Primary consumers browsing courses, paying via Razorpay, watching lessons, taking quizzes, messaging peers/instructors, attending live classes, and earning certificates.
2. **Administrators / Course Operators (Implemented):** Privileged users (`role: 'admin' | 'superadmin'`) managing courses, reviewing students/payments, moderating reviews, posting announcements, and unlocking certificates.
3. **Instructors / Teachers (Partially Represented):** Mentioned in `README.md:17` ("Instructor dashboard") and `live-class.html:100` (`Host: Instructor`), but **not yet separated into a distinct role or dedicated Instructor Portal**—instructor capabilities currently piggyback on `admin` / `superadmin` privileges (`live-class.html:113`, `adminMiddleware.js:24`).
4. **Public Employers / Verifiers (Implemented):** Unauthenticated visitors using `verify-certificate.html` (or scanning a certificate QR code) to verify authenticity.

### 2.4 Existing Business Capabilities
Observed directly in source code:
- **Catalog & Discovery:** Category filtering (`Web Dev`, `Data Science`, `Mobile Dev`, `Design`) and keyword search (`courses.html`, `courseController.js:20-29`).
- **User Onboarding & Referral Growth Loop:** Email/password & Google OAuth signup (`auth.js:68-153`), phone collection (`complete-profile.html`), automatic personal referral code generation (`authController.js:14-22`, e.g., `ASHA210`), and flat **₹100 referral discount** during checkout (`paymentService.js:4`, `checkout.html:140-156`).
- **Monetization & Tax Calculation:** Course pricing in INR (`₹`) with **18% GST** calculation and optional ₹100 referral discount computed server-side (`paymentService.js:40-53`), integrated with Razorpay Checkout (`checkout.html:171-226`) and an opt-in offline demo checkout mode (`ALLOW_DEMO_PAYMENTS=true`).
- **Self-Paced Learning Workspace:** HTML5 video player, modular curriculum sidebar, lesson completion tracking, progress percentages, cloud-synced notes, downloadable `.txt` study notes, Pomodoro focus timer (`25:00`), and verified-enrollment course reviews (`course-player.js:1-301`).
- **Server-Graded Assessment & Gamification:** Multi-question quizzes (`quizController.js:35-177`) that map scores to 5 rank tiers (`Fail < 40`, `Bronze 40-59`, `Silver 60-79`, `Gold 80-94`, `Platinum 95-100` in `utils/calculateRank.js:9-15`) and update a global leaderboard (`leaderboard.html`).
- **Verifiable Certification:** Admin approval queue, server-generated A4 landscape PDF certificates (`certificateGenerator.js:24-86`) with embedded QR codes (`qrGenerator.js:8-24`), authenticated PDF download, LinkedIn share URL, and public verification (`verify-certificate.html`).
- **Real-Time Engagement:** Token-authenticated Socket.io server (`socketHandler.js:22-264`) powering global online presence, room-scoped live whiteboards & live polls, live class chat, 1-on-1 direct messaging, and real-time student dashboard announcements (`dashboard.html:267-313`).
- **AI Study Tutor (Optional Live LLM):** `POST /api/ai/chat` (`publicController.js:77-117`) connects to Gemini 2.0 Flash when `GEMINI_API_KEY` is configured, falling back to static study guidance otherwise.

### 2.5 Current Business Model
- **Implemented Model:** Direct **B2C per-course purchase** in INR (`₹`) + **18% GST** + **member-get-member referral discount** (₹100 off per purchase using a peer or promo referral code).
- **Not Yet Implemented:** Subscriptions/memberships, multi-course shopping cart, instructor revenue-share payouts, automated GST invoices, promo expiry/usage limits, or referral reward payouts to the referrer.

### 2.6 Complete User Journey (Currently Coded Flow)
1. **Visitor** lands on `index.html` -> views hero stats, demo modal, trending courses, features, testimonials, or submits contact/newsletter forms.
2. **Registration** on `signup.html` or Google OAuth on `login.html` -> syncs profile via `POST /api/auth/register` -> completes phone & referral code on `complete-profile.html` (`PUT /api/auth/profile`).
3. **Discovery & Purchase** on `courses.html` -> clicks "Enroll Now" -> `checkout.html?courseId=...` -> applies optional referral code (`GET /api/auth/referral/:code`) -> creates order (`POST /api/payments/create-order`) -> completes Razorpay modal -> verifies signature (`POST /api/payments/verify`) -> unlocks course.
4. **Learning** on `dashboard.html` -> opens `course-details.html?id=...` -> watches lessons, saves notes, marks lessons complete (`PUT /api/courses/:id/progress`), posts review (`POST /api/reviews`).
5. **Assessment & Certification** on `quiz.html?courseId=...` -> submits answers (`POST /api/quizzes/submit`) -> views score/rank on `quiz-result.html` -> requests certificate (`POST /api/certificates/request`) -> admin unlocks on `admin-panel/certificates.html` or `admin-dashboard.html` -> student views QR & downloads PDF on `certificate.html` -> employer verifies on `verify-certificate.html`.
6. **Live & Social** via `live-class.html` (whiteboard, chat, polls) and `messages.html` (direct messages) and `leaderboard.html`.

### 2.7 Current Development Stage & Unresolved Ambiguities
- **Current Development Stage:** **Late Alpha / Feature-Complete Prototype Codebase (Pre-Integration & Pre-Production Hardening)**. All core pages, REST routes, database models, and Socket.io handlers have been implemented in source code, and backend unit/mocked-integration tests pass (`6/6`). However, **live end-to-end execution against real Firebase, Razorpay, and a live browser has NOT been verified in this audit**, and several production essentials (separate Instructor role/portal, Firebase Storage media uploads, `firestore.rules` & `firestore.indexes.json`, rate limiting, automated UI/E2E tests, CI/CD, and mobile responsiveness on `live-class.html`/`messages.html`/`admin-panel`) are incomplete or broken.
- **Cannot Be Determined From Code Alone:**
  1. Target commercial launch timeline, initial pricing/GST compliance requirements (whether prices are tax-inclusive or exclusive in target market), and refund SLA.
  2. Whether Instructors will be external revenue-sharing creators (Udemy marketplace model) or internal salaried staff (upGrad/cohort model).
  3. Live Firebase Console rules (`firestore.rules`), existing production Firestore documents, and whether Razorpay live KYC keys or Gemini API quota have been provisioned.
  4. Intended hosting split (single Render service serving static + API, vs. Vercel frontend + Render backend as described in `DEPLOYMENT.md` vs. `Deployment_Guide.md`).
