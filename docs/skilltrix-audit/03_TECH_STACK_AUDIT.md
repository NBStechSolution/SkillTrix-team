# 03 — Technology Stack Audit (Phase 3)

## 1. Planned vs. Actual Technology Verification

The audit prompt noted that previously planned technologies might include **Supabase, PostgreSQL, and Supabase Authentication**. Inspection of `edtech-platform/backend/package.json`, `edtech-platform/backend/config/firebase.js`, `edtech-platform/database/`, and `edtech-platform/frontend/scripts/config.js` confirms:

- **Supabase, PostgreSQL, and Supabase Authentication are NOT present anywhere in the repository.**
- The codebase actually uses **Firebase Authentication**, **Cloud Firestore (NoSQL)**, **Firebase Admin SDK**, and **Firebase Storage** (initialized in `firebase.js:24,49`, unused for uploads).

| Layer | Planned Candidate (Prompt) | Actual Repository Technology | Version / Source |
| :--- | :--- | :--- | :--- |
| Markup | HTML5 | Vanilla HTML5 | 25 `.html` files |
| Styling | CSS3 | Vanilla CSS3 + CSS Variables | `main.css`, `dashboard.css`, `darkmode.css` + inline `<style>` |
| Frontend JS | JavaScript | Vanilla ES2022 Modules (`<script type="module">`) | Browser native ESM |
| Runtime | Node.js | Node.js | Host `v24.22.1` |
| Backend Framework | Express.js | Express.js | `4.22.3` (`^4.19.2`) |
| Real-Time Engine | Socket.io | Socket.io | Server `4.8.4` (`^4.7.5`), Client `4.7.5` CDN |
| Database | Supabase / PostgreSQL | **Cloud Firestore (Firebase)** | `firebase-admin@12.7.0`, Web SDK `10.9.0` |
| Auth Provider | Supabase Auth | **Firebase Authentication** | Email/Password + Google OAuth |
| Payments | — | Razorpay Node SDK + Checkout JS | `razorpay@2.9.8` |
| Document / QR | — | PDFKit + QRCode | `pdfkit@0.15.2`, `qrcode@1.5.4` |
| AI Tutor (Optional) | — | Gemini REST API (`gemini-2.0-flash`) | Native `fetch` in `publicController.js:89` |

---

## 2. Technology-by-Technology Evaluation

### 2.1 HTML5 + CSS3 + Vanilla ES-Module JavaScript (Frontend & Admin)
- **Purpose:** Render the Student Portal and Admin Panel without a build step.
- **Current Implementation:** 25 multi-page HTML files importing shared ES modules (`config.js`, `api.js`, `auth.js`, `courses.js`, `presence.js`) and page controllers (`frontend/pages/**/*.js`).
- **Advantages:** Zero build pipeline, zero framework lock-in, immediate deployment on any static host or Express static middleware.
- **Limitations:** Heavy duplication of `<nav>`, `<aside>`, and `<style>` blocks across 25 HTML files; manual DOM manipulation (`document.createElement` / `innerHTML`); no automated frontend testing, bundling, or CSS purging; no client-side router/shared layout state.
- **Compatibility / Scalability / Maintainability:** Works across modern evergreen browsers; maintainability degrades rapidly as pages and interactive modals grow (e.g., multi-module course builders).
- **Verdict:** **Retain for MVP / Upgrade incrementally.** Do not rewrite to Next.js/React before stabilizing and launching MVP; extract shared navbar/sidebar web components or partials and consolidate inline CSS into modular stylesheets (`auth.css`, `admin.css`, `player.css`) first.

### 2.2 Node.js + Express.js (`edtech-platform/backend/server.js`)
- **Purpose:** REST API server, static asset server, Razorpay/PDF/QR orchestration, and HTTP server for Socket.io.
- **Current Implementation:** Modular routes -> controllers -> `database/` models -> `services/` -> `firebase.js`. Includes CORS, JSON body parsing (`2mb` limit), global error middleware, and `createServerApp()` factory for tests.
- **Advantages:** Fast startup, clean separation of concerns, test-friendly app factory, huge ecosystem.
- **Limitations:** Missing security middleware (`helmet`, `express-rate-limit`), missing schema validation (`zod`/`joi`), missing structured logging (`pino`/`winston`), single-process monolith.
- **Scalability / Maintainability:** Easily scales to 10k+ registered users with stateless REST endpoints (once in-memory Socket.io state and local PDF disk storage are externalized).
- **Verdict:** **Retain and harden.** Add `helmet`, rate limiting, `zod` input validation, and structured logging.

### 2.3 Socket.io (`4.8.4` server / `4.7.5` CDN client)
- **Purpose:** Online presence, room-isolated live whiteboard + polls + live class chat, and 1-on-1 direct messaging.
- **Current Implementation:** `edtech-platform/backend/services/socketHandler.js` authenticates handshakes via Firebase ID tokens and manages `connectedUsers`, `userSockets`, `roomPolls`, and `roomBoards` in process memory.
- **Advantages:** Automatic WebSocket/polling fallback, clean room abstractions, low-latency whiteboard & poll synchronization.
- **Limitations:** In-memory `Map` state breaks multi-instance horizontal scaling unless paired with `@socket.io/redis-adapter`; whiteboard stroke replay buffer (`MAX_STROKES_PER_ROOM = 2000`) vanishes on server restart.
- **Verdict:** **Retain.** Add Redis adapter and stroke throttling when scaling beyond 1 backend instance.

### 2.4 Cloud Firestore + Firebase Authentication (`firebase-admin@12.7.0` + Web SDK `10.9.0`)
- **Purpose:** Identity management (Email/Password, Google OAuth, password reset) and NoSQL persistence for all entities.
- **Current Implementation:** Server-side Firebase Admin access in `database/*.js` plus direct client Firestore `onSnapshot` listeners in `dashboard.html:267`, `leaderboard.html:60`, and `live-class.html:157`.
- **Advantages:** Serverless Auth + real-time listeners out of the box, fast initial setup, generous free Spark/Blaze entry tier.
- **Limitations:**
  1. **No relational joins or foreign-key constraints:** Admin analytics (`getAdminStats`, `payments`, `certificates`) read whole collections into memory (`getAllStudents()`, `getAllPayments()`, `getAllCertificates()`), which becomes expensive and slow at scale (Firestore charges per document read).
  2. **Composite index requirements:** Queries combining `where` + `orderBy` (`live-class.html:157`) fail in production unless `firestore.indexes.json` is deployed.
  3. **Missing `firestore.rules` in repo:** Client-side Firestore listeners (`dashboard.html`, `leaderboard.html`, `live-class.html`) depend entirely on rules configured manually in the Firebase Console.
  4. **Mismatch with Supabase/PostgreSQL goal (if planned):** Relational billing, reporting, coupons, instructor payouts, and RBAC audit trails are significantly cleaner in PostgreSQL (Supabase) than Firestore.
- **Verdict:** **Retain Firebase Auth & Firestore for 30–60 day MVP** (adding `firestore.rules`, `firestore.indexes.json`, and pagination/aggregation counters), OR migrate relational data (courses, enrollments, payments, invoices, payouts) to PostgreSQL/Supabase only after MVP validation if complex relational reporting/payouts become central.

### 2.5 Razorpay (`2.9.8`), PDFKit (`0.15.2`), QRCode (`1.5.4`)
- **Purpose:** INR payment collection, A4 certificate PDF rendering, QR verification generation.
- **Current Implementation:** Well-encapsulated in `paymentService.js`, `certificateGenerator.js`, and `qrGenerator.js`.
- **Limitations:** Generated PDFs are written to local ephemeral disk (`edtech-platform/certificates/generated/${certificateId}.pdf`), which gets wiped on Render restarts (partially mitigated by on-demand regeneration in `certificateController.js:167-177`, though uploading generated PDFs to Firebase Storage or Cloudflare R2 is cleaner); Razorpay webhooks (`payment.captured`, `refund.processed`) are not implemented yet (relies on client callback only).
- **Verdict:** **Retain.** Add Razorpay server-to-server webhook handling and cloud object storage for generated PDFs/course videos.

---

## 3. Overall Stack Verdict
The existing **Express + Socket.io + Firebase + Razorpay + Vanilla ESM** stack is **sufficient for launching an MVP and early commercial cohorts (up to ~10k registered users)** without a full rewrite. The highest-ROI improvements are hardening security/storage/pagination around this stack rather than rewriting the framework.
