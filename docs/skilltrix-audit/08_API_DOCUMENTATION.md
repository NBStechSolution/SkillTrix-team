# 08 — Complete API & WebSocket Documentation (Phase 6 Inventory)

Base URL: `/api` (mounted in `edtech-platform/backend/server.js:56-68`). Auth header: `Authorization: Bearer <Firebase_ID_Token>`.

---

## 1. REST API Inventory (45 Endpoints)

| Endpoint | Method | Purpose | Auth | Allowed Roles | Request Params / Body | Response Structure | DB Collections | Frontend Usage | Status & Issues |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Server health probe | No | Public | — | `{ status, message }` | None | Not called by UI | Verified in test |
| `/api/auth/register` | `POST` | Sync/create student profile from token | Yes | Any authed | Body: `{ displayName, phone?, appliedReferral? }` | `{ message, data: student }` | `students`, `counters` | `auth.js:24` | Verified in test; referral codes can collide |
| `/api/auth/profile` | `GET` | Fetch (or auto-create) own profile | Yes | Any authed | — | `{ data: student }` | `students`, `counters` | `api.js:128`, `courses.js:25` | Implemented (unverified live) |
| `/api/auth/profile` | `PUT` | Update name, phone, photoUrl, referral | Yes | Any authed | Body: `{ displayName?, phone?, photoUrl?, appliedReferral? }` | `{ message, data: student }` | `students` | `auth.js:201`, `profile.html:124,141` | Implemented (unverified live) |
| `/api/auth/referral/:code` | `GET` | Validate promo or peer referral code | Yes | Any authed | Param: `code` | `{ valid, code, discount }` | `students` | `payments.js:9`, `checkout.html:143` | Verified in test |
| `/api/courses` | `GET` | List courses (`category`, `search`, `includeDrafts`) | No | Public | Query: `category, search, includeDrafts` | `{ data: course[] }` | `courses`, `settings` | `courses.js:8`, `manage-courses.html:77` | Verified in test; **no admin gate on `includeDrafts=true`**, unpaginated |
| `/api/courses/:id` | `GET` | Get course, modules & reviews | No | Public | Param: `id` | `{ data: { ...course, reviews } }` | `courses`, `reviews` | `course-player.js:33`, `checkout.html:114`, `add-course.js:20` | Implemented (unverified live) |
| `/api/courses/:id/progress` | `GET` | Get resume timestamp & completed lessons | Yes | Enrolled / Admin | Param: `id` | `{ data: progress }` | `students`, `student_progress` | `course-progress.js:4` | Implemented |
| `/api/courses/:id/progress` | `PUT` | Save resume position or complete lesson | Yes | Enrolled / Admin | Body: `{ completedLessonId?, lastLessonId?, timestamp? }` | `{ message, data: progress }` | `students`, `courses`, `student_progress` | `course-progress.js:9`, `course-player.js:145,160` | Verified in test |
| `/api/courses/:id/notes` | `GET` | Load student personal notes | Yes | Enrolled / Admin | Param: `id` | `{ data: { uid, courseId, content } }` | `students`, `student_notes` | `course-progress.js:17` | Implemented |
| `/api/courses/:id/notes` | `PUT` | Save student personal notes | Yes | Enrolled / Admin | Body: `{ content }` | `{ message, data }` | `students`, `student_notes` | `course-progress.js:22` | Verified in test |
| `/api/courses` | `POST` | Create new course | Yes | Admin / SuperAdmin | Body: `{ title, description, category, price, instructor, theme?, status?, modules? }` | `{ message, id, data }` | `courses` | `add-course.js:82` | Verified in test |
| `/api/courses/:id` | `PUT` | Update course & modules | Yes | Admin / SuperAdmin | Param: `id`, Body: partial course | `{ message, data }` | `courses` | `add-course.js:77` | Verified in test |
| `/api/courses/:id` | `DELETE` | Delete course | Yes | Admin / SuperAdmin | Param: `id` | `{ message }` | `courses` | `manage-courses.html:109` | Verified in test |
| `/api/quizzes/:courseId/questions` | `GET` | Get quiz questions (answers stripped) | Yes | Enrolled / Admin | Param: `courseId` | `{ data: { courseId, title, passingScore, questions } }` | `students`, `quizzes` | `quiz-engine.js:20` | Verified in test |
| `/api/quizzes/:courseId` | `PUT` | Create/update quiz questions | Yes | Admin / SuperAdmin | Body: `{ title, passingScore, questions }` | `{ message, data }` | `quizzes` | `add-course.js:95` | Implemented |
| `/api/quizzes/submit` | `POST` | Grade answers server-side & update leaderboard | Yes | Enrolled / Admin | Body: `{ courseId, answers }` | `{ message, data: { score, rank, passed, ... } }` | `students`, `quizzes`, `quizResults`, `leaderboard`, `courses` | `quiz-engine.js:91` | Verified in test |
| `/api/quizzes/:courseId` | `GET` | Fetch latest quiz result for student | Yes | Any authed | Param: `courseId` | `{ data: result }` | `quizResults` | `quiz-result.js:17` | Implemented |
| `/api/payments/config` | `GET` | Get public Razorpay `keyId` & `demoMode` | No | Public | — | `{ data: { razorpayConfigured, keyId, demoMode } }` | None | `payments.js:4`, `checkout.html:115` | Implemented |
| `/api/payments/create-order` | `POST` | Create authoritative Razorpay/demo order | Yes | Any authed | Body: `{ courseId, referralCode? }` | `{ data: { id, amount, currency, pricing, demoMode, ... } }` | `courses`, `students`, `paymentOrders` | `payments.js:14` | Verified in test (demoMode) |
| `/api/payments/verify` | `POST` | Verify HMAC signature & unlock course | Yes | Any authed | Body: `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` | `{ message, courseId }` | `paymentOrders`, `students`, `courses`, `payments` | `payments.js:22` | Verified in test (demoMode) |
| `/api/payments/my` | `GET` | Student's payment history | Yes | Any authed | — | `{ data: payment[] }` | `payments` | **UNUSED by frontend** | Missing frontend consumer |
| `/api/payments` | `GET` | List all payment transactions | Yes | Admin / SuperAdmin | — | `{ data: payment[] }` | `payments` | `payments.html:66` | Unpaginated |
| `/api/certificates/my` | `GET` | Student's certificates + QR data URLs | Yes | Any authed | — | `{ data: cert[] }` | `certificates` | `certificate-view.js:18` | Implemented |
| `/api/certificates` | `GET` | List all certs (optional `?status=`) | Yes | Admin / SuperAdmin | Query: `status` | `{ data: cert[] }` | `certificates` | `certificate-unlock.js:18` | Unpaginated |
| `/api/certificates/request` | `POST` | Request cert after passing quiz | Yes | Enrolled / Admin | Body: `{ courseId }` | `{ message, certificateId, data }` | `students`, `certificates`, `quizResults`, `courses` | `quiz-result.js:61` | Verified in test |
| `/api/certificates/:certificateId/unlock` | `POST` | Approve cert & generate QR-PDF | Yes | Admin / SuperAdmin | Param: `certificateId` | `{ message, data }` | `certificates`, `students`, `courses` | `admin-auth.js:21`, `certificate-unlock.js:58` | Verified in test; local disk PDF |
| `/api/certificates/:certificateId/download` | `GET` | Stream unlocked certificate PDF | Yes | Owner / Admin | Param: `certificateId` | `application/pdf` binary | `certificates`, `students` | `certificate-view.js:103`, `admin-auth.js:29` | Verified in test |
| `/api/certificates/verify/:certificateId` | `GET` | Public verification of unlocked cert | No | Public | Param: `certificateId` | `{ verified: true, data }` | `certificates` | `certificate-verify.js:15` | Verified in test |
| `/api/students/dashboard` | `GET` | Aggregated dashboard stats + progress | Yes | Any authed | — | `{ data: { profile, stats, enrolledCourses, certificates } }` | `students`, `courses`, `student_progress`, `certificates`, `quizResults` | `dashboard.html:161`, `profile.html:103` | Verified in test |
| `/api/students/contacts` | `GET` | Non-PII user directory for DMs | Yes | Any authed | — | `{ data: [{ uid, name, role }] }` | `students` | `messages.html:107` | Exposes all platform users |
| `/api/students` | `GET` | List/search students | Yes | Admin / SuperAdmin | Query: `search` | `{ data: student[] }` | `students` | `student-manager.js:14` | Unpaginated |
| `/api/reviews/course/:courseId` | `GET` | Get reviews for a course | No | Public | Param: `courseId` | `{ data: review[] }` | `reviews` | `course-player.js:273` | Implemented |
| `/api/reviews` | `POST` | Submit review & recalculate rating | Yes | Enrolled / Admin | Body: `{ courseId, rating, comment }` | `{ message, data }` | `reviews`, `students`, `courses` | `course-player.js:289` | Verified in test; allows duplicate user reviews |
| `/api/reviews` | `GET` | List all reviews | Yes | Admin / SuperAdmin | — | `{ data: review[] }` | `reviews` | `reviews.html:72` | Unpaginated |
| `/api/reviews/:id` | `DELETE` | Delete review & recalculate rating | Yes | Admin / SuperAdmin | Param: `id` | `{ message }` | `reviews`, `courses` | `reviews.html:99` | Implemented |
| `/api/admin/stats` | `GET` | Revenue, active students, certs, courses, pending approvals | Yes | Admin / SuperAdmin | — | `{ data: { totalRevenue, activeStudents, certificatesIssued, totalCourses, pendingApprovals } }` | `students`, `courses`, `payments`, `certificates` | `admin-dashboard.html:114` | Verified in test; scans 4 collections |
| `/api/admin/announcements` | `POST` | Publish real-time announcement | Yes | Admin / SuperAdmin | Body: `{ title, message }` | `{ message, id, data }` | `announcements` | `admin-dashboard.html:160` | Implemented |
| `/api/messages/:peerId` | `GET` | Fetch DM thread history | Yes | Any authed | Param: `peerId` | `{ data: message[] }` | `directMessages` | `messages.html:148` | Verified in test; unpaginated |
| `/api/messages/:peerId` | `POST` | Send DM via REST fallback | Yes | Any authed | Param: `peerId`, Body: `{ text }` | `{ data: message }` | `directMessages` | `messages.html:179` | Verified in test |
| `/api/leaderboard` | `GET` | Top N leaderboard entries | No | Public | Query: `limit` | `{ data: entry[] }` | `leaderboard` | `leaderboard.js:8` | Verified in test; scans entire collection |
| `/api/public/stats` | `GET` | Public counts for landing hero | No | Public | — | `{ data: { coursesCount, studentsCount, certificatesCount, avgRating } }` | `courses`, `students`, `certificates` | `hero-section.js:5` | Scans 3 collections publicly! |
| `/api/contact` | `POST` | Save contact inquiry | No | Public | Body: `{ name, email, message }` | `{ message }` | `contacts` | `features-section.js:15` | Verified in test; no rate limit / CAPTCHA |
| `/api/newsletter` | `POST` | Save newsletter email | No | Public | Body: `{ email }` | `{ message }` | `newsletter` | `footer.js:20` | Verified in test; no rate limit / double opt-in |
| `/api/ai/chat` | `POST` | AI Study Tutor Q&A (Gemini / fallback) | Yes | Any authed | Body: `{ question }` | `{ data: { reply, source } }` | None | `dashboard.html:231` | Implemented (Gemini key absent locally) |

---

## 2. Socket.io Real-Time Events (`edtech-platform/backend/services/socketHandler.js`)

- **Handshake Auth (`socketHandler.js:44-73`):** Requires `socket.handshake.auth.token` (verified via Firebase Auth + resolved against `students`).
- **Client -> Server Events:** `user_join`, `join_class`, `draw_line`, `clear_board` (admin only), `launch_poll` (admin only), `close_poll` (admin only), `vote_poll` (once per UID), `live_chat_message`, `private_message`.
- **Server -> Client Events:** `presence_update`, `room_viewers`, `whiteboard_history`, `draw_line`, `clear_board`, `poll_sync`, `live_chat_message`, `private_message`.

---

## 3. Missing APIs Identified
- `POST /api/payments/webhook` (Razorpay server-to-server webhook) & `POST /api/payments/:id/refund`
- `POST /api/uploads` (signed URL or multipart upload to Firebase Storage for course videos, PDF notes, avatars)
- `GET/POST/PUT /api/assignments` & `/api/submissions`
- `GET/POST/PUT/DELETE /api/coupons` (replacing hardcoded `PROMO_REFERRAL_CODES`)
- `DELETE /api/auth/account` (GDPR/account deletion)
- `GET /api/admin/contacts`, `GET /api/admin/newsletter`, `PUT /api/admin/students/:uid/role`
- `PUT /api/certificates/:id/revoke`
- Dedicated Instructor routes (`/api/instructor/courses`, `/api/instructor/earnings`, `/api/instructor/students`)
