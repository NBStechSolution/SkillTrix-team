# SkillTrix AI Context Pack

## Project Identity
- **Name:** SkillTrix (`edtech-platform/`)
- **Type:** Hybrid B2C EdTech LMS (self-paced courses, server-graded quizzes, QR-verifiable PDF certificates, live Socket.io whiteboard/polls/DMs).
- **Stage:** Late Alpha / Feature-Complete Prototype Codebase (~60% overall weighted completion; ~76% MVP coded; ~49% production readiness).

## Repository Structure
- `edtech-platform/backend/` — Canonical Express + Socket.io server (`server.js`), `config/{firebase.js,seedData.js}`, `middleware/{authMiddleware.js,adminMiddleware.js}`, `routes/` (10 files), `controllers/` (10 files), `services/{paymentService.js,certificateGenerator.js,qrGenerator.js,rankCalculator.js,socketHandler.js}`, `tests/{mockStore.js,platform.test.js}`.
- `edtech-platform/database/` — 8 Firestore repository modules (`students`, `courses`, `quizzes`, `payments`, `certificates`, `reviews`).
- `edtech-platform/frontend/` — Vanilla ES modules (`scripts/{config.js,api.js,auth.js,courses.js,darkmode.js,leaderboard.js,payments.js,presence.js}`, `components/`, `pages/`, `public/` 17 HTML views, `styles/{main.css,dashboard.css,darkmode.css}`).
- `edtech-platform/admin-panel/` — 8 HTML admin pages + `admin-js/{admin-auth.js,add-course.js,student-manager.js,certificate-unlock.js}`.
- `edtech-platform/utils/` — ID/rank/QR helpers (`createQR.js` is unused).

## Actual Technology Stack
- **Frontend:** Vanilla HTML5, CSS3 (CSS Variables), Browser ES Modules (no bundler). CDN: Firebase Web SDK `10.9.0`, Socket.io `4.7.5`, Razorpay Checkout.
- **Backend:** Node.js (`v24.22.1`), Express `4.22.3`, Socket.io `4.8.4`, Razorpay `2.9.8`, PDFKit `0.15.2`, QRCode `1.5.4`, `firebase-admin` `12.7.0`.
- **Database & Auth:** **Cloud Firestore (NoSQL) + Firebase Authentication** *(NOT Supabase/PostgreSQL)*.

## Development Setup & Constraints
- **IMPORTANT Host Quirk:** `/Users/kotanaveen/Documents/virtual company/bin/{node,npm}` shadows `/usr/local/bin/` and launches Electron (`bad option`). Always invoke `/usr/local/bin/node` directly (or fix `PATH`).
- **Start Server:** `/usr/local/bin/node edtech-platform/backend/server.js` (serves API, Socket.io, `/frontend`, `/admin-panel` on `PORT || 5000`; loads `edtech-platform/backend/.env`).
- **Run Tests:** `/usr/local/bin/node --test edtech-platform/backend/tests/*.test.js` (isolated `NODE_ENV=test` with `mockStore.js`; requires loopback port binding outside restricted sandboxes).
- **Important Constraints:** Never commit `.env` or `serviceAccountKey.json`; never hit live Firebase/Razorpay during tests (`firebase.js:7` skips real init when `NODE_ENV === 'test'`).

## Important Files & Architecture Decisions
- `backend/config/firebase.js`: Exports `getDb()`, `getAuth()`, `setTestAdapters()`, `resetAdapters()`.
- `frontend/scripts/config.js` & `api.js`: Single Firebase client config + dynamic `getApiBaseUrl()` + fresh Firebase JWT `Authorization: Bearer` headers + `escapeHtml()` XSS guard.
- `backend/services/paymentService.js`: Authoritative server-side `computeOrderTotals(price, hasReferral)` (`+18% GST`, `-₹100` referral) + timing-safe HMAC verification (`ALLOW_DEMO_PAYMENTS=true` only for offline demos).
- `backend/services/certificateGenerator.js`: Writes A4 PDFs with QR pointing to `${FRONTEND_URL}/verify-certificate.html?id=...`.

## Database Schema Summary (Firestore Collections)
`students` (doc ID = `uid`, contains `role`, `studentId`, `enrolledCourses[]`, `certificates[]`, `myReferralCode`), `counters/students`, `courses` (`modules[]`, `price`, `enrolled`, `rating`), `student_progress` (`${uid}_${courseId}`), `student_notes` (`${uid}_${courseId}`), `quizzes` (`courseId`), `quizResults`, `leaderboard` (`uid`), `paymentOrders` (`orderId`), `payments`, `certificates` (`CERT-YYYY-HEX`), `reviews`, `directMessages` (`threadId`), `live_chat` (`roomId`), `announcements`, `contacts`, `newsletter`, `settings/catalogSeeded`.

## API Inventory Summary (45 Endpoints)
- `/api/auth`: `POST /register`, `GET /profile`, `PUT /profile`, `GET /referral/:code`
- `/api/courses`: `GET /`, `GET /:id`, `GET|PUT /:id/progress`, `GET|PUT /:id/notes`, `POST /`, `PUT /:id`, `DELETE /:id`
- `/api/quizzes`: `GET /:courseId/questions`, `PUT /:courseId`, `POST /submit`, `GET /:courseId`
- `/api/payments`: `GET /config`, `POST /create-order`, `POST /verify`, `GET /my` (unused), `GET /`
- `/api/certificates`: `GET /my`, `GET /`, `POST /request`, `POST /:certificateId/unlock`, `GET /:certificateId/download`, `GET /verify/:certificateId`
- `/api/students`: `GET /dashboard`, `GET /contacts`, `GET /`
- `/api/reviews`: `GET /course/:courseId`, `POST /`, `GET /`, `DELETE /:id`
- `/api/admin`: `GET /stats`, `POST /announcements`
- `/api/messages`: `GET /:peerId`, `POST /:peerId`
- `/api`: `GET /health`, `GET /leaderboard`, `GET /public/stats`, `POST /contact`, `POST /newsletter`, `POST /ai/chat`

## Known Issues & Pending Priorities
1. **P0 Security/Config:** Fix CORS `callback(null, true)` bypass (`backend/server.js:24`); author/deploy `firestore.rules` + `firestore.indexes.json` (`live_chat` composite index); configure Razorpay keys + webhook endpoint.
2. **P1 Bugs & Mobile UI:** Fix video seek before `loadedmetadata` (`course-player.js:91-92`); fix broken mobile layouts (`live-class.html`, `messages.html`, `admin-panel/*.html`, `profile.html`); add touch events & resize redraw in `live-class.html`; add mobile navbar menu; fix dark sidebar logo `mix-blend-mode`; build multi-module/multi-question admin editors; move generated PDFs to Firebase Storage.
3. **P2 Hardening & Missing Flows:** Gate `?includeDrafts=true` (`courseController.js:23`); fix `seedAttempted` early lock (`seedData.js:229`); add `helmet`, rate limiting, `zod` validation, pagination, student `my-orders` page, `instructor` RBAC/portal, assignments.

## Unverified Assumptions
- Live Firebase Auth + Cloud Firestore + Security Rules behavior on project `skilltrix-afc26`.
- Live Razorpay Checkout modal & webhook signature flow.
- Live browser rendering across desktop (`1440px`) and mobile (`375px`) viewports (Chrome remote debugging unavailable during audit).
- Live Gemini API tutor responses (`GEMINI_API_KEY` not set).

## Recommended Next Action
Execute **Phase 1 Stabilization** (`TSK-01`, `TSK-02`, `TSK-04`, `TSK-11`): enforce strict CORS in `backend/server.js:24`, fix `course-player.js:91-92` `loadedmetadata` video seek, fix `seedAttempted` placement in `seedData.js:229`, gate `includeDrafts=true` in `courseController.js:23`, and create `firestore.rules` + `firestore.indexes.json`, then run a live browser + Firebase smoke verification.
