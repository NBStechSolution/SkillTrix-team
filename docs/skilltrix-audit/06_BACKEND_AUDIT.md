# 06 — Backend Deep Audit (Phase 6)

## 1. Server Initialization & Application Architecture

- **Primary Entrypoint:** `edtech-platform/backend/server.js` (wrapped by `edtech-platform/server.js:2`).
- **Startup Flow:**
  1. Loads `edtech-platform/backend/.env` via `dotenv.config({ path: path.join(__dirname, '.env') })` (`server.js:2`).
  2. `createServerApp()` creates an Express app + Node `http.Server` (`server.js:11-13`).
  3. Initializes Socket.io (`new Server(server, { cors })`) and attaches `attachSocketHandlers(io)` (`server.js:30-31`).
  4. Registers `cors`, `express.json({ limit: '2mb' })`, `express.urlencoded({ extended: true })` (`server.js:33-35`).
  5. Ensures runtime folders (`../uploads`, `../certificates/generated`) exist (`server.js:38-41`).
  6. Serves static directories (`/uploads`, `/certificates`, `/frontend`, `/admin-panel`) and redirects `/` to `/frontend/public/index.html` (`server.js:44-53`).
  7. Mounts 10 routers under `/api/*`, plus `/api/health`, `/api/*` 404 catch-all, and global error middleware (`server.js:56-84`).

---

## 2. Middleware, Auth, Authorization & Configuration

1. **Authentication (`edtech-platform/backend/middleware/authMiddleware.js:6-32`):**
   - `createVerifyToken(authGetter = getAuth)` parses `Authorization: Bearer <token>`, returns `401` on missing/empty header, `503` if Firebase Auth isn't initialized, `403` on verification failure, and assigns decoded Firebase claims to `req.user`.
   - **Strength:** Uses `getAuth()` cleanly and supports test injection.
2. **Admin Authorization (`edtech-platform/backend/middleware/adminMiddleware.js:7-41`):**
   - Checks `req.user.role` / `req.user.admin` custom claims first, then reads `db.collection('students').doc(req.user.uid)` (with `'users'` fallback), enforcing `role === 'admin' || role === 'superadmin'`.
   - **Gap:** Only binary student vs. admin roles exist; no `instructor`, `support`, or `content_manager` RBAC granularity.
3. **CORS Bug (`edtech-platform/backend/server.js:19-28`):**
   - `corsOptions.origin` computes `allowedOrigins` from `process.env.CORS_ORIGINS`, **but line 24 unconditionally calls `callback(null, true)`** for unrecognized origins instead of rejecting them!
4. **Configuration & Seeding (`edtech-platform/backend/config/seedData.js:225-267`):**
   - `ensureStarterCatalog()` sets `seedAttempted = true` at line 229 *before* checking `if (!db) return;` or running Firestore calls inside `try/catch`. A transient failure permanently suppresses seeding for that server process.
5. **Missing Operational Middleware:**
   - No `helmet` security headers.
   - No `express-rate-limit` on auth, payment, contact, newsletter, or AI endpoints.
   - No schema validation library (`zod`/`joi`) — validation is manual `if (!field)` checks.
   - No file upload middleware (`multer`) or Firebase Storage upload pipeline — `/uploads` mount is unused.
   - No request logger (`morgan`/`pino`) or error tracking (Sentry).
   - No background job queue or email service (`nodemailer` / transactional email templates).

---

## 3. Domain Controllers & Services Audit

| Module | File | Key Business Logic | Identified Gaps / Risks |
| :--- | :--- | :--- | :--- |
| Auth | `authController.js` (196L) | Token-derived `registerUser`, auto-create `getUserProfile`, editable `updateUserProfile`, referral check (`PROMO_REFERRAL_CODES` + `myReferralCode` lookup) | Non-unique referral codes possible (`FIRSTNAME` + last 3 phone digits can collide); promo codes hardcoded instead of DB-backed; missing `DELETE /api/auth/account` |
| Courses | `courseController.js` (208L) | Catalog filters, CRUD, enrollment-gated lesson progress (`completedLessons`, `progressPercent`) & cloud notes | `updateCourse` overwrites `modules` wholesale; no pagination on `getAllCourses`; no lesson video/PDF upload endpoint |
| Quizzes | `quizController.js` (207L) | Strips `correctIndex` on fetch, grades answers server-side, updates `quizResults`, `students.{averageScore, rank}`, and `leaderboard` cumulative score | No max attempts/cooldown; no randomized question ordering; `submitQuiz` doesn't update course completion status directly |
| Payments | `paymentController.js` (173L) + `paymentService.js` (130L) | Server-calculated `price + 18% GST - ₹100 referral`, Razorpay order creation + timing-safe HMAC verification, enrollment + counter increment | **No Razorpay webhook handler** (`payment.captured`/`refund`); **no duplicate-order cleanup/idempotency lock** beyond `orderRecord.status === 'paid'`; **no refund endpoint** |
| Certificates | `certificateController.js` (214L) + `certificateGenerator.js` (90L) | Enforces enrollment + passing quiz (`>=40%`), avoids duplicates, generates A4 PDF + QR pointing to `FRONTEND_URL`, streams PDF download, public verify | Ephemeral local disk storage (`certificates/generated/`) instead of Firebase Storage; PDF regenerated synchronously inside request; no certificate revocation endpoint |
| Students | `studentController.js` (103L) | Aggregates enrolled courses + progress + unlocked certs + best quiz avg for dashboard; exposes non-PII `contacts` list; admin student search | Admin student list fetches entire `students` collection (`getAllStudents()`) without pagination; `getMessagingContacts` returns ALL users on the platform (privacy/scale concern at >1k users) |
| Reviews | `reviewController.js` (96L) | Enrollment-gated review submission, recalculates course `rating` & `reviewsCnt`, admin delete | Allows multiple reviews from the same student on the same course (no uniqueness check per `(uid, courseId)`) |
| Admin | `adminController.js` (62L) | Aggregates revenue, active students, unlocked certs, courses, pending approvals; posts announcements | `getAdminStats` performs 4 full-collection scans on every dashboard load instead of maintaining atomic counters |
| Messages | `messageController.js` (79L) | Persists DMs under `directMessages` using deterministic `threadId = [uidA, uidB].sort().join('_')` | Fetches all messages in a thread without pagination/limit; no unread badge count tracking |
| Public / AI | `publicController.js` (119L) | Platform stats, contact form save, newsletter save, Gemini 2.0 Flash study tutor | Unauthenticated `/api/contact` & `/api/newsletter` lack rate limiting/CAPTCHA; `askAiTutor` has no token/cost quota per user |
| Realtime | `socketHandler.js` (264L) | Firebase token socket handshake, per-UID multi-tab presence, room-scoped whiteboard/polls/chat, admin-gated clear/poll launch, single-vote poll, targeted DMs | In-memory `roomPolls` & `roomBoards` lost on restart & incompatible with horizontal scaling; no rate limit on `draw_line` / `live_chat_message` |
