# 07 — Database & Firestore Audit (Phase 7 — Supabase Discrepancy Noted)

## 1. Database Provider & Scope Verification

- **Database Provider in Code:** **Google Cloud Firestore** (NoSQL document database) accessed via `firebase-admin` (`edtech-platform/backend/config/firebase.js:1-106`) on the backend and Firebase Web SDK `10.9.0` (`firebase/firestore`) on select frontend views (`dashboard.html:267`, `leaderboard.html:60`, `live-class.html:157`).
- **Supabase / PostgreSQL Status:** **Not used.** There are zero PostgreSQL schemas, SQL migrations, `pg`/`@supabase/supabase-js` packages, or RLS SQL policies in the repository.
- **Live Schema Verification Status:** **Not verified against live Cloud Firestore.** Per audit rules, live production database state was not queried or modified. All schema details below are derived from `edtech-platform/database/*.js`, `edtech-platform/backend/controllers/*.js`, `edtech-platform/backend/config/seedData.js`, and client listeners.

---

## 2. Repository Firestore Collections Schema

| Collection | Doc ID Strategy | Key Fields & Types (Inferred from Models/Controllers) | Written By | Read By |
| :--- | :--- | :--- | :--- | :--- |
| `students` | Firebase `uid` | `uid: string`, `email: string`, `displayName: string`, `phone: string\|null`, `photoUrl: string\|null`, `studentId: string (STU-XXXXX)`, `role: 'student'\|'admin'\|'superadmin'`, `enrolledCourses: string[]`, `certificates: string[]`, `appliedReferral: string\|null`, `myReferralCode: string`, `averageScore: number`, `rank: string`, `createdAt: Timestamp`, `updatedAt: Timestamp` | `authController`, `paymentController`, `certificateController`, `quizController` | `adminMiddleware`, `authController`, `studentController`, `courseController`, `quizController`, `certificateController`, `adminController` |
| `counters` | `'students'` | `count: number` (atomic transaction counter for `STU-XXXXX`) | `studentProfile.generateNextStudentId` | `studentProfile.generateNextStudentId` |
| `courses` | Auto ID or `'course_1..3'` | `title: string`, `description: string`, `category: string`, `price: number`, `instructor: string`, `theme: string`, `rating: number`, `reviewsCnt: number`, `enrolled: number`, `status: 'Published'\|'Draft'`, `modules: Array<{id, title, lessons: Array<{id, title, duration, videoUrl, summary}>}>`, `createdAt`, `updatedAt` | `seedData`, `courseController`, `paymentController`, `reviewController` | `courseController`, `paymentController`, `quizController`, `certificateController`, `studentController`, `adminController` |
| `student_progress` | `${uid}_${courseId}` | `uid: string`, `courseId: string`, `completedLessons: string[]`, `lastLessonId: string\|null`, `timestamp: number`, `progressPercent: number`, `lastUpdated: Timestamp` | `courseController.updateCourseProgress` | `courseController.getCourseProgress`, `studentController.getStudentDashboard` |
| `student_notes` | `${uid}_${courseId}` | `uid: string`, `courseId: string`, `content: string`, `updatedAt: Timestamp` | `courseController.saveCourseNotes` | `courseController.getCourseNotes` |
| `quizzes` | `courseId` (or auto ID) | `courseId: string`, `title: string`, `passingScore: number`, `questions: Array<{id, question, options: string[], correctIndex: number}>`, `updatedAt: Timestamp` | `seedData`, `quizController.upsertQuiz` | `quizController.getQuizQuestions`, `quizController.submitQuiz` |
| `quizResults` | Auto ID | `uid: string`, `courseId: string`, `courseTitle: string`, `score: number`, `rank: string`, `passed: boolean`, `correctCount: number`, `totalQuestions: number`, `passingScore: number`, `submittedAt: Timestamp` | `quizController.submitQuiz` | `quizController.getQuizResult`, `certificateController.requestCertificate`, `studentController.getStudentDashboard` |
| `leaderboard` | `uid` | `uid: string`, `name: string`, `score: number` (cumulative best course points), `averageScore: number`, `rank: string`, `coursesCompleted: number`, `updatedAt: Timestamp` | `quizController.submitQuiz` | `quizController.getLeaderboard`, `leaderboard.html` (`onSnapshot`) |
| `paymentOrders` | Razorpay `order_id` | `orderId: string`, `uid: string`, `courseId: string`, `courseTitle: string`, `referralCode: string\|null`, `basePrice: number`, `tax: number`, `discount: number`, `total: number`, `currency: 'INR'`, `demoMode: boolean`, `demoSecret: string\|null`, `status: 'created'\|'paid'`, `paymentId?: string`, `createdAt`, `updatedAt` | `paymentController.createOrder`, `verifyPayment` | `paymentController.verifyPayment` |
| `payments` | Auto ID | `uid: string`, `studentName: string`, `studentEmail: string`, `courseId: string`, `courseTitle: string`, `orderId: string`, `paymentId: string`, `amount: number`, `basePrice: number`, `tax: number`, `discount: number`, `referralCode: string\|null`, `currency: 'INR'`, `status: 'success'`, `timestamp: Timestamp` | `paymentController.verifyPayment` | `paymentController.getMyPayments`, `paymentController.getAllPayments`, `adminController.getAdminStats` |
| `certificates` | `CERT-YYYY-HEX` | `certificateId: string`, `uid: string`, `studentId: string`, `studentName: string`, `courseId: string`, `courseName: string`, `instructor: string`, `score: number`, `rank: string`, `status: 'pending_approval'\|'unlocked'`, `completionDate?: string`, `verificationUrl?: string`, `pdfUrl?: string`, `requestedAt`, `unlockedAt`, `updatedAt` | `certificateController.requestCertificate`, `unlockCertificate` | `certificateController.*`, `studentController`, `adminController` |
| `reviews` | Auto ID | `uid: string`, `studentName: string`, `courseId: string`, `courseTitle: string`, `rating: number (1-5)`, `comment: string`, `createdAt: Timestamp` | `reviewController.createReview` | `reviewController.getReviewsByCourse`, `getAllReviews`, `courseController.getCourseById` |
| `directMessages` | Auto ID | `threadId: string (sorted uidA_uidB)`, `senderId: string`, `senderName: string`, `targetId: string`, `text: string`, `time: number (epoch ms)`, `timestamp: Timestamp` | `messageController.saveDirectMessage` | `messageController.getConversationHistory` |
| `live_chat` | Auto ID | `roomId: string`, `uid: string`, `senderName: string`, `role: string`, `color: string`, `text: string`, `time: number`, `timestamp: Timestamp` | `socketHandler` (`live_chat_message`) | `live-class.html` (`onSnapshot`) |
| `announcements` | Auto ID | `title: string`, `message: string`, `createdBy: string (uid)`, `timestamp: Timestamp` | `adminController.createAnnouncement` | `dashboard.html` (`onSnapshot`) |
| `contacts` | Auto ID | `name: string`, `email: string`, `message: string`, `createdAt: Timestamp` | `publicController.submitContact` | None (no admin UI reader yet) |
| `newsletter` | Lowercase `email` | `email: string`, `subscribedAt: Timestamp` | `publicController.subscribeNewsletter` | None (no admin UI reader yet) |
| `settings` | `'catalogSeeded'` | `seededAt: Timestamp`, `version: number` | `seedData.ensureStarterCatalog` | `seedData.ensureStarterCatalog` |

*(Legacy reference: `adminMiddleware.js:20` also checks `'users'` as a read-only fallback if a doc is missing in `'students'`.)*

---

## 3. Database Relationship Diagram (Mermaid ER)

```mermaid
erDiagram
    STUDENTS ||--o{ STUDENT_PROGRESS : tracks
    STUDENTS ||--o{ STUDENT_NOTES : writes
    STUDENTS ||--o{ QUIZ_RESULTS : submits
    STUDENTS ||--o| LEADERBOARD : ranks_on
    STUDENTS ||--o{ PAYMENT_ORDERS : initiates
    STUDENTS ||--o{ PAYMENTS : completes
    STUDENTS ||--o{ CERTIFICATES : earns
    STUDENTS ||--o{ REVIEWS : authors
    STUDENTS ||--o{ DIRECT_MESSAGES : sends_receives
    STUDENTS ||--o{ LIVE_CHAT : posts

    COURSES ||--o{ STUDENT_PROGRESS : has
    COURSES ||--o{ STUDENT_NOTES : has
    COURSES ||--|| QUIZZES : evaluates_with
    COURSES ||--o{ QUIZ_RESULTS : produces
    COURSES ||--o{ PAYMENT_ORDERS : billed_for
    COURSES ||--o{ PAYMENTS : purchased_in
    COURSES ||--o{ CERTIFICATES : certifies
    COURSES ||--o{ REVIEWS : receives
```

---

## 4. Storage, Indexes, Rules & Integrity Gaps

1. **Missing `firestore.rules` in Repository:** Client SDKs read `announcements` (`dashboard.html:267`), `leaderboard` (`leaderboard.html:60`), and `live_chat` (`live-class.html:157`) directly. No checked-in `firestore.rules` file exists to enforce read-only public/authenticated permissions and prevent arbitrary client writes!
2. **Missing `firestore.indexes.json`:** `live-class.html:157` executes `query(collection(db, "live_chat"), where("roomId", "==", roomId), orderBy("timestamp", "asc"))`, which **requires a Firestore composite index (`roomId ASC, timestamp ASC`)** or throws an index-required error in production.
3. **Firebase Storage Unwired:** `firebase.js:49` initializes `storage`, and `.env.example` includes `FIREBASE_STORAGE_BUCKET`, but certificates (`certificateGenerator.js:15`) save to local disk, and course videos/avatars store external URLs instead of Storage buckets.
4. **Full Collection Scans & Cost Risk:** `getAllStudents()`, `getAllPayments()`, `getAllCertificates()`, `getAllReviews()`, `getTopLeaderboard()` (`resultModel.js:64` reads the entire `leaderboard` collection instead of `.orderBy('score','desc').limit(limitCount)`) and `getAdminStats()` scan every document on read.
5. **Denormalization Drift Risk:** `studentName` and `courseName` are copied onto `certificates`, `reviews`, and `payments`. Updating a student's name or course title does not propagate to historical records (acceptable for immutable certificates/receipts, problematic for reviews/leaderboard if not updated).
6. **Missing Collections for Commercial EdTech:** `assignments`, `submissions`, `coupons` (currently hardcoded in `authController.js:3-12`), `instructors`, `payouts`, `refunds`, `supportTickets`, `activityLogs`.
7. **Backup & Disaster Recovery:** No scheduled Firestore export scripts (`gcloud firestore export`), retention policies, or migration versioning exist in the codebase.
