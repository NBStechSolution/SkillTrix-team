# SkillTrix — Master Pre-Deployment Completion & Audit Prompt

## Role & Objective
Act as Principal Software Architect, Senior Full-Stack Engineer, Firebase Specialist, UI/UX Reviewer, and QA Lead. Take the SkillTrix EdTech platform (`edtech-platform/`) to 100% deploy-ready completion for same-day launch with **online Razorpay payments placed intentionally on hold**.

---

## Core Constraints & Rules
1. Keep the existing architecture intact: Vanilla HTML5/CSS3/ES Modules + Express.js + Socket.io + Firebase Auth/Firestore/Storage.
2. **Hold Payments:** Keep real/live Razorpay checkout keys disabled (`ALLOW_DEMO_PAYMENTS=false` in production); do NOT require Razorpay to test or use the learning workflow. Provide smooth 1-click **Free Course Enrollment (`price === 0`)** and an optional controlled pre-launch enrollment mode while keeping paid checkout guarded cleanly.
3. Never expose `.env` keys/tokens/private keys, never weaken existing tests, and verify every changed flow.

---

## Execution Checklist

### Phase A — Full End-to-End Workflow Audit (Login/Signup -> Certificate Verify)
1. **Authentication & Redirects:**
   - Verify `signup.html` -> `complete-profile.html` -> `dashboard.html` and `?redirect=` handling across `login.html` / `auth.js` / `api.js`.
   - Fix any protocol-relative open-redirect (`//evil.com`) and reset stale `authReadyPromise` races in `api.js`.
   - Ensure Admin login redirects to `admin-panel/admin-dashboard.html`.
2. **Course Discovery & Enrollment (Payments On Hold):**
   - Implement `POST /api/courses/:id/enroll` for free (`price === 0`) courses (plus opt-in pre-launch free-access toggle `ALLOW_PAYMENT_HOLD_ENROLL=true` if owner wants all courses temporarily free).
   - Seed a free starter course (`course_4`, `price: 0`, full lessons + quiz) in `seedData.js` so Day-1 users can complete the entire journey without payment keys.
   - Update `course-card.js`, `course-player.js`, and `checkout.html` with "Enroll Free", clean locked course overlay (`!isEnrolled`), and clear payment-hold messaging on paid courses.
3. **Course Player -> Notes -> Assignments -> Quiz -> Certificate:**
   - Ensure video player hides/locks quiz & note actions until enrolled, restores playback position after `loadedmetadata`, supports speed/shortcuts, Pomodoro timer, cloud notes, and assignment submission.
   - Ensure Final Quiz submits answers cleanly -> `quiz-result.html` requests certificate -> Admin unlocks (`admin-dashboard.html` / `certificates.html`) -> Student downloads QR PDF (`certificate.html`) -> Public verifies ID (`verify-certificate.html`).
4. **Live Class, Direct Messages & Admin Console:**
   - Verify CORS allows `PATCH` (`cors.js`) for admin support ticket updates (`support.html`).
   - Verify auto-origin handling for PaaS platforms (`RENDER_EXTERNAL_URL` etc.) alongside explicit `CORS_ORIGINS` / `FRONTEND_URL`.
   - Ensure consistent navigation links, mobile drawers, dark-mode contrast, and zero JS console or static HTML issues across all views.

### Phase B — Firebase & Production Readiness Check
1. Verify Frontend Firebase SDK (`frontend/scripts/config.js`) and Backend Firebase Admin (`backend/.env` / `backend/config/firebase.js`) point to the same project and connect cleanly.
2. Verify `firestore.rules`, `firestore.indexes.json`, Storage upload hooks, and `.env` requirements for deployment (`Render` / `Dockerfile` / single-host vs split `Vercel + Render`).
3. List exact Firebase Console & deployment steps required from the project owner.

### Phase C — Upgrade Recommendations & Verification
1. Propose practical high-ROI product/UX upgrades for post-launch iterations.
2. Add/update automated regression tests for free enrollment, redirect safety, `PATCH` CORS, starter free catalog, and run the entire test suite + static verification + preview server check.
