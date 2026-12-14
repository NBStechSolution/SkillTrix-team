# 21 — Production Launch Checklist (Phase 20)

## 1. Secrets, Git & Environment Readiness
- [ ] Initialize Git repository (`git init`) and confirm `git status` does **not** track `.env`, `edtech-platform/.env`, `edtech-platform/backend/.env`, `serviceAccountKey.json`, or `node_modules/`.
- [ ] Rotate any credentials previously held on local workstations before production deployment.
- [ ] Set production environment variables on Render / host: `NODE_ENV=production`, `PORT=5000`, `FRONTEND_URL`, strict `CORS_ORIGINS`, Firebase Admin credentials, `RAZORPAY_KEY_ID` (`rzp_live_...`), `RAZORPAY_KEY_SECRET`, `ALLOW_DEMO_PAYMENTS=false`.
- [ ] Configure authorized OAuth domains in Firebase Console (`Authentication -> Settings -> Authorized domains`).

## 2. Security & Database Gates
- [ ] Fix CORS rejection fallback in `edtech-platform/backend/server.js:24`.
- [ ] Deploy strict `firestore.rules` (block client writes to `payments`, `certificates`, `students.role`, `quizzes`; allow authenticated reads only where appropriate).
- [ ] Deploy `firestore.indexes.json` (covering `live_chat`: `roomId ASC, timestamp ASC`).
- [ ] Add `helmet`, `express-rate-limit`, and `zod` schema validation middleware.
- [ ] Gate `GET /api/courses?includeDrafts=true` behind admin/instructor role verification.

## 3. Payments, Storage & Core User Journeys
- [ ] Implement and test Razorpay `POST /api/payments/webhook` with live webhook secret.
- [ ] Migrate generated certificate PDFs from local disk (`certificates/generated/`) to Firebase Storage (or Cloudflare R2).
- [ ] Fix video resume `loadedmetadata` listener in `course-player.js:91-92`.
- [ ] Fix mobile responsive layouts on `live-class.html`, `messages.html`, `profile.html`, `index.html`, and `admin-panel/*.html`.
- [ ] Verify end-to-end live flow in desktop + mobile browsers: Signup -> Google Login -> Complete Profile -> Browse -> ₹1 Live Razorpay Checkout -> Watch Lesson -> Submit Quiz -> Admin Unlock -> Download PDF -> Scan QR on `verify-certificate.html`.

## 4. DevOps, Observability & Recovery
- [ ] Set up GitHub Actions CI (`node --check`, `node --test`, Playwright E2E, `npm audit`).
- [ ] Configure uptime monitoring (`/api/health`) and Sentry error tracking.
- [ ] Enable automated daily Cloud Firestore backups (`gcloud firestore export`).
- [ ] Document rollback procedure (pin previous Render deploy + keep backward-compatible Firestore schema changes).
