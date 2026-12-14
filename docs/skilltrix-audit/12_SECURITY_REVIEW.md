# 12 — Defensive Security and Privacy Review (Phase 11)

## 1. Positive Defensive Controls Already Implemented

1. **Server-Side Token Verification (`authMiddleware.js:6-32`):** All protected endpoints verify Firebase ID tokens with `getAuth().verifyIdToken()` and fail closed (`401`/`403`/`503`) with zero unauthenticated bypass.
2. **Authoritative Server Pricing & Timing-Safe HMAC (`paymentService.js:40-119`, `paymentController.js:44-50`):** Checkout ignores client-supplied `amount`, looks up course price in Firestore, validates referral codes server-side, checks order ownership (`orderRecord.uid !== uid`), and uses `crypto.timingSafeEqual` for signature comparison.
3. **Server-Side Quiz Grading (`quizController.js:8-25,91-177`):** `correctIndex` is stripped before sending questions to students, and client-supplied `score` fields are ignored.
4. **Certificate Eligibility & Verification (`certificateController.js:10-67`):** Certificates verify enrollment and a passing quiz score (`>= 40%`), stay unverifiable (`404`) while `pending_approval`, and only expose public verification fields (no email/phone) after admin unlock.
5. **XSS Output Encoding (`api.js:23-30`):** Frontend and admin renderers consistently pass dynamic strings through `escapeHtml()`.
6. **Authenticated WebSockets (`socketHandler.js:44-73,142-186,220-244`):** Socket.io verifies Firebase tokens on handshake, derives `senderId` & `role` server-side, restricts board-clear and poll-launch to admins, enforces one vote per user, and sends `private_message` exclusively to sender & target sockets.
7. **Secrets Exclusion (`.gitignore:75-80,133-135`):** `.env` and `serviceAccountKey.json` are gitignored.

---

## 2. Security & Privacy Findings (Defensive)

| Severity | Finding | File & Line Evidence | Defensive Recommendation |
| :--- | :--- | :--- | :--- |
| **High** | **CORS Origin Check Bypass:** `corsOptions.origin` unconditionally runs `callback(null, true)` even when origin is not in `allowedOrigins` | `backend/server.js:20-25` | Reject unlisted origins with `callback(new Error('Not allowed by CORS'))` when `NODE_ENV === 'production'`. |
| **High** | **Missing `firestore.rules` in Repo:** Frontend accesses `announcements`, `leaderboard`, `live_chat` directly from Firestore SDK without checked-in rules | `dashboard.html:267`, `leaderboard.html:60`, `live-class.html:157` | Create and deploy strict `firestore.rules` denying client writes across all collections and scoping reads appropriately. |
| **High** | **No Rate Limiting or Security Headers:** Missing `helmet` and `express-rate-limit` on `/api/contact`, `/api/newsletter`, `/api/payments/*`, `/api/ai/chat`, `/api/certificates/verify/*` | `backend/server.js:33-68` | Add `helmet()` (configured for CDN scripts/CSP) and route-specific rate limiters. |
| **Medium** | **Unprotected Draft Course Query:** `GET /api/courses?includeDrafts=true` allows any unauthenticated visitor to inspect unpublished courses | `courseController.js:23` | Only honor `includeDrafts=true` when `req.user` is authenticated and holds `admin`/`instructor` role. |
| **Medium** | **User Directory Enumeration Risk:** `GET /api/students/contacts` returns all platform students' `uid` & `displayName` to any logged-in student | `studentController.js:67-84` | Scope contacts to shared enrolled courses/instructors or paginated search rather than dumping the entire user table. |
| **Medium** | **Unauthenticated Public Stats Full Scans:** `GET /api/public/stats` triggers 3 full-collection Firestore reads on every landing page hit | `publicController.js:6-29` | Cache platform stats in memory (TTL 5 min) or use atomic counter docs. |
| **Medium** | **Certificate ID Brute-Force / Predictability:** `generateCertificateID()` uses 3 random bytes (`24 bits`, ~16.7M combinations/year) | `utils/generateCertificateID.js:7-11` | Increase entropy to 6+ random bytes (`crypto.randomBytes(6)`) and rate-limit `/api/certificates/verify/:id`. |
| **Medium** | **Photo URL Arbitrary External URL Input:** `PUT /api/auth/profile` stores unvalidated `photoUrl` rendered into `<img src>` | `authController.js:158-160`, `profile.html:109` | Validate URL scheme (`https://` only) and domain allowlist or replace with Firebase Storage upload. |
| **Low** | **No Payment Webhook Signature Endpoint:** Relies solely on client callback for Razorpay confirmation | `paymentController.js:87` | Implement Razorpay `payment.captured` webhook using raw body + `X-Razorpay-Signature`. |
| **Low** | **Missing Structured Schema Validation:** Request validation relies on ad-hoc checks without length/type bounds | `backend/controllers/*.js` | Adopt `zod` or `joi` request validation middleware; enforce max lengths on notes, chat, reviews, contact messages. |
| **Low** | **Local `backend/.env` Present on Disk:** Contains Firebase service account env vars locally; ensure never committed if `.git` is initialized | `edtech-platform/backend/.env` | Keep strictly outside VCS; rotate keys before sharing repository snapshots. |

---

## 3. Secure Development Checklist
- [ ] Enforce strict CORS allowlist in `backend/server.js:24`
- [ ] Add `helmet` + `express-rate-limit` middleware
- [ ] Deploy version-controlled `firestore.rules` & `firestore.indexes.json`
- [ ] Gate `includeDrafts=true` behind admin/instructor check
- [ ] Add `zod` validation schemas & max string lengths on all POST/PUT routes
- [ ] Implement Razorpay webhook verification with raw body parser
- [ ] Enforce `https:` URL validation on `photoUrl` and lesson `videoUrl`
- [ ] Upgrade certificate ID entropy and add audit logging for admin mutations
- [ ] Run `npm audit` cleanly once network/CI is enabled
