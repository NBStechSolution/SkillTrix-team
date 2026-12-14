# 09 — User Roles and Permissions Audit (Phase 8)

## 1. Existing Implemented Roles in Codebase

Inspection of `edtech-platform/backend/middleware/adminMiddleware.js:13,34` and `authController.js:84`:
- **Guest (Unauthenticated):** Implicit; accesses public landing, catalog, leaderboard, certificate verification, contact, newsletter, login/signup.
- **Student (`role: 'student'`):** Default role assigned on registration (`authController.js:84`).
- **Admin / SuperAdmin (`role: 'admin' | 'superadmin'`):** Checked identically by `verifyAdmin` (`adminMiddleware.js:13,34`). **There is currently NO functional distinction between `admin` and `superadmin`**, and **Instructor capabilities are merged into `admin`**.

---

## 2. Evaluation of Target 8-Role RBAC Model

| Role | Currently Exists? | Business Justification for SkillTrix | Recommended Action |
| :--- | :--- | :--- | :--- |
| 1. **Guest** | Yes (implicit) | Browse catalog, preview details, verify certificates, submit inquiries | Retain; guard `includeDrafts=true` & public stat scans |
| 2. **Student** | Yes (`student`) | Purchase, learn, take quizzes, review, earn certificates, chat | Retain; scope contact visibility |
| 3. **Instructor** | **No** (merged into `admin`) | Needed for multi-instructor scaling (course ownership, grading, live hosting, earnings without platform-wide user/payment access) | **Add (`instructor`)** with resource-ownership middleware |
| 4. **Admin** | Yes (`admin`) | Day-to-day operations: approve certs/courses, moderate reviews, manage students/payments | Retain; separate from `superadmin` |
| 5. **Super Admin** | Partial (alias of `admin`) | Sensitive system actions: assign roles, configure payouts/coupons, revoke certs, view audit logs | **Differentiate (`superadmin`)** |
| 6. **Support Staff** | **No** | Handle contact tickets, payment inquiries, certificate status checks without editing courses or deleting data | **Add post-MVP (`support`)** |
| 7. **Content Manager** | **No** | Edit course metadata, landing testimonials, announcements without financial/user PII access | **Optional (`content_manager`)** for scaling teams |
| 8. **Organization Manager** | **No** | Required only if expanding to B2B corporate/university seat licensing | **Future B2B (`org_manager`)** |

---

## 3. Target Role & Permission Matrix

Legend: **C**=Create, **R**=Read, **U**=Update, **D**=Delete, **A**=Approve/Unlock, **P**=Publish, **DL**=Download, **Own**=Scoped to own resources, **—**=Denied.

| Resource / Action | Guest | Student | Instructor (Target) | Admin | Super Admin | Support (Target) | Content Mgr (Target) | Org Mgr (B2B Future) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Public Catalog / Verify Cert | R | R | R | R | R | R | R | R |
| Profile & Password | — | R, U (Own) | R, U (Own) | R, U (Own) | R, U (Own) | R, U (Own) | R, U (Own) | R, U (Own) |
| Enroll / Checkout / Own Orders | — | C, R (Own) | — | R (All) | R, Refund | R (All) | — | C, R (Org Seats) |
| Course Player / Progress / Notes | — | R, U (Enrolled) | R (Own) | R | R | — | R | R (Org Progress) |
| Courses & Curriculum | — | R (Published) | C, R, U (Own) | C, R, U, D, P, A | C, R, U, D, P, A | R | C, R, U (Drafts) | R |
| Quizzes & Assignments | — | R, Submit (Enrolled) | C, U, Grade (Own) | C, R, U, D | C, R, U, D | — | C, U | — |
| Certificates | Verify Only | Request, DL (Own) | R (Own Course) | R, A, DL | R, A, Revoke, DL | R (Status) | — | R, DL (Org) |
| Reviews | R | C (Enrolled) | R (Own Course) | R, D | R, D | R | R, D | — |
| Live Class (Whiteboard / Polls) | — | Join, Chat, Vote | Host, Clear, Poll (Own) | Host, Clear, Poll | Host, Clear, Poll | — | — | — |
| Student / User Directory | — | Contacts Only | Enrolled Students (Own) | R (All) | C, R, U, Role, D | R (Basic) | — | R, Invite (Org) |
| Coupons / Payouts / System Config | — | Apply Coupon | R (Own Earnings) | R, C (Coupons) | Full Control | R (Coupons) | — | — |
| Announcements / Support Tickets | Contact Only | R / C (Own) | C (Course) | C, R, U | C, R, U, D | R, Resolve | C, R | R |

---

## 4. Missing Authorization Controls to Implement Immediately
1. **`GET /api/courses?includeDrafts=true`** (`courseController.js:23`): Currently unauthenticated! Any guest can pass `?includeDrafts=true` and view unpublished draft courses. Must require `verifyToken + verifyAdmin` (or `instructor`) for `includeDrafts`.
2. **Instructor Ownership Middleware:** Add `verifyCourseOwnerOrAdmin` so instructors can only modify/host live classes for courses where `course.instructorId === req.user.uid`.
3. **Firebase Custom Claims Sync:** Move primary role checks to signed Firebase Custom Claims (`admin.auth().setCustomUserClaims(uid, { role })`) updated exclusively by `superadmin` endpoints, eliminating a Firestore read on every admin API call while preserving Firestore mirror sync.
4. **Admin Escalation Prevention:** Ensure no public or student-accessible endpoint (`POST /api/auth/register`, `PUT /api/auth/profile`) ever accepts `role` from `req.body` (currently safe in `authController.js`, must stay strictly enforced via allowlist validation).
