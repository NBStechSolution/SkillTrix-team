# 20 — Complete Development Roadmap (Phase 19)

**Assumptions:** 1 Full-Stack Developer assisted by AI tools working **6 productive hours/day** (~30 hours/week; 30-day = ~180h, 60-day = ~360h, 90-day = ~540h). All hour estimates below reflect realistic coding + debugging + testing time.

---

## 1. Dependency-Ordered 19-Phase Master Roadmap

| Phase | Objective | Existing vs. Missing | Key Tasks & Files | Est. Hours |
| :--- | :--- | :--- | :--- | :---: |
| **1. Stabilization** | Fix P0/P1 runtime & security bugs | Backend & UI exist; `ISS-001`..`ISS-008`, `ISS-011`, `ISS-012` open | Strict CORS (`server.js`), fix `seedData` flag, gate `includeDrafts`, fix `course-player.js` `loadedmetadata` seek, add touch + resize redraw in `live-class.html` | **10h** |
| **2. Code Cleanup & Architecture** | Remove dead files/deps, consolidate inline CSS/navbars | `utils/createQR.js`, `database.js`, `express-async-handler` unused; 20 inline `<style>` blocks | Remove dead files/deps, move logo locally, extract `auth.css`, `player.css`, `admin.css`, `toast.js`, `modal.js`, fix host `PATH` note | **12h** |
| **3. Database Completion** | Secure Firestore, add indexes, counters & new collections | 8 models exist; missing `firestore.rules`, `firestore.indexes.json`, pagination | Write & deploy `firestore.rules` + `firestore.indexes.json`, add `.orderBy().limit()` & pagination, add `coupons`, `assignments`, `auditLogs` models | **16h** |
| **4. Auth & Role Management** | Complete auth lifecycle & separate `instructor` / `superadmin` | Email/Google login & admin guard exist; missing email verify, OTP, `instructor` role | Add email verification banner, `requires-recent-login` re-auth, `DELETE /api/auth/account`, `instructor` RBAC middleware & custom claims sync | **18h** |
| **5. UI/UX Redesign (Responsive & Polish)** | Fix all broken mobile layouts & polish visual consistency | `live-class`, `messages`, `profile`, `admin-panel` break on `<768px`; `alert()` popups | Add mobile hamburger menu (`navbar.js`), mobile tabs for `live-class` & `messages`, admin drawer + responsive tables, replace `alert()` with `toast.js`, add `404.html`/`500.html` | **24h** |
| **6. Student Module Completion** | Close student UI gaps | Dashboard, player, quiz, cert, profile exist | Add `my-orders.html` (calling `/api/payments/my`), wishlist/bookmarks, real ToS/Privacy pages, rank SVG badges | **16h** |
| **7. Instructor Module Creation** | Build dedicated role-scoped `/instructor-panel/` | Currently merged into admin | Create instructor application + admin approval, `/instructor-panel/` scoped to `instructorId`, student performance view & earnings summary | **32h** |
| **8. Admin Panel Completion** | Upgrade admin operations & moderation | 7 admin pages work at basic level | Add pagination, cert filters/revoke, support inbox (`contacts`), category/coupon management, audit logs viewer | **20h** |
| **9. Course & Learning Management** | Multi-module authoring & real media hosting | 1-lesson form & external sample MP4 URLs | Build dynamic multi-module/multi-lesson editor, Firebase Storage upload for PDFs/thumbnails, HLS video streaming integration | **26h** |
| **10. Assignments, Quizzes & Certificates** | Multi-question quiz editor, assignments, cloud PDFs | Backend multi-question quiz & PDF/QR work; assignments missing; local PDFs | Build multi-question quiz editor UI + countdown timer, add assignments & grading, store certificate PDFs in Firebase Storage | **28h** |
| **11. Payment Integration** | Production Razorpay webhooks, GST invoices, refunds | Order + HMAC verify work (`demoMode`) | Configure live Razorpay test keys, add `POST /api/payments/webhook`, PDF GST invoices, admin refund flow, 1-click free enroll | **20h** |
| **12. Real-Time Features** | Production-ready Socket.io & live sessions | Auth sockets, rooms, polls, DMs exist in memory | Add `@socket.io/redis-adapter`, stroke rate-limiting, attendance logging, multi-option polls, unread DM counters | **18h** |
| **13. Notifications & Communication** | Transactional emails & targeted notifications | Only global `announcements` feed exists | Integrate Resend/SES for welcome, payment receipt, cert unlock, and live-class reminder emails + per-user notifications | **16h** |
| **14. Testing & QA** | Comprehensive automated & manual verification | 6 mocked backend tests pass; 0 E2E/emulator tests | Add Firebase Emulator tests, Playwright E2E suite (desktop + mobile + dark mode), Razorpay test-mode verification, Lighthouse/axe audit | **30h** |
| **15. Security & Performance** | Production hardening & caching | Missing `helmet`, rate limits, `zod`, caching | Add `helmet`, `express-rate-limit`, `zod` validation, in-memory/Redis caching for `/public/stats` & `/courses`, atomic stat counters | **18h** |
| **16. Production Deployment** | Git, CI/CD, hosting, monitoring | No `.git`, no CI, no monitoring | Initialize GitHub repo, GitHub Actions CI, Render + Vercel/Cloudflare setup, Sentry error tracking, Firestore scheduled backups | **16h** |
| **17. MVP Launch** | Go-live validation & smoke tests | — | Seed production catalog, verify live Razorpay ₹1 test transaction, DNS/SSL check, launch checklist sign-off | **10h** |
| **18. Advanced & AI Features** | Differentiators post-MVP | Optional Gemini endpoint exists | Course-context AI doubt solver, AI quiz generator for instructors, daily streaks, skill assessments | **40h** |
| **19. Commercial Scaling** | Multi-tenant / high-scale readiness | — | Subscriptions/memberships, instructor automated payouts, Algolia/Typesense search, B2B Org Manager portal | **60h+** |
| **Total** | | | **Phases 1–17 (Production Commercial Launch): ~330h** / **Phases 1–19: ~430h** | **~430h** |

---

## 2. Realistic Timeline Execution Plans (6h/day, 5 days/week = 30h/week)

### A. 30-Day MVP Plan (~130–150 Productive Hours)
- **Goal:** Launch a rock-solid single-tenant SkillTrix MVP (Admins author courses; Students buy, learn, pass quizzes, attend live classes, and verify QR certificates).
- **Included Phases:** Phases 1, 2, 3, 5 (critical mobile fixes + toasts), 6 (basic student receipts), 8 (filter tabs), 9 (multi-module editor + storage PDFs), 10 (multi-question quiz UI + Storage PDFs), 11 (live Razorpay + webhooks), 14 (Playwright + emulator smoke), 15 (CORS/`helmet`/rate-limit/`zod`), 16 & 17 (Deploy + Launch).
- **Realistically Excluded from 30 Days:** Separate Instructor Marketplace & Payouts (Phase 7), Assignments grading (Phase 10 partial), Transactional Email suite (Phase 13), Redis Socket clustering (Phase 12 scale), Advanced AI/B2B (Phases 18–19).

### B. 60-Day Commercial Beta Plan (~260–280 Productive Hours)
- **Includes everything in 30-Day MVP, PLUS:**
  - Phase 4 (Full RBAC with `instructor` & `superadmin`, email verification, account deletion)
  - Phase 7 (Dedicated Instructor Portal & analytics)
  - Phase 10 (Assignments submission & grading)
  - Phase 11 (Automated PDF GST invoices & refund handling)
  - Phase 13 (Resend/SES transactional emails & support inbox)
- **Excluded from 60 Days:** B2B Organization Manager, subscriptions, coding playground, multi-region Redis/Kafka scaling.

### C. 90-Day Production Commercial Plan (~390–430 Productive Hours)
- **Includes everything in 60-Day Plan, PLUS:**
  - HLS adaptive video streaming CDN integration (Cloudflare Stream / Mux)
  - Redis caching + `@socket.io/redis-adapter` horizontal clustering (Phase 12 & 15)
  - Full Playwright + Firebase Emulator CI regression suite & load testing (Phase 14)
  - Phase 18 AI Doubt Clarification, Daily Streaks & Gamification Badges
  - Phase 19 Subscription Pass & Coupon Engine ready for scale
