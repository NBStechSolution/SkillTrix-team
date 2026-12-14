# 11 — Application Workflow Analysis (Phase 10)

## 1. Workflow Diagrams (Mermaid)

### 1.1 Auth, Registration & Onboarding Flow
```mermaid
flowchart TD
    A[User opens login.html or signup.html] --> B{Method?}
    B -->|Email Signup| C[Firebase createUserWithEmailAndPassword]
    B -->|Google OAuth| D[Firebase signInWithPopup]
    B -->|Email Login| E[Firebase signInWithEmailAndPassword]
    C --> F[POST /api/auth/register with Bearer Token]
    D --> F
    E --> F
    F --> G[Verify ID Token & create/sync students/uid + STU-XXXXX]
    G --> H{Phone present?}
    H -->|No| I[complete-profile.html -> PUT /api/auth/profile]
    H -->|Yes| J{Role == admin/superadmin?}
    I --> K[Generate myReferralCode -> dashboard.html]
    J -->|Yes| L[admin-panel/admin-dashboard.html]
    J -->|No| K
```

### 1.2 Payment & Enrollment Flow
```mermaid
flowchart TD
    A[Click Enroll on course-card] --> B[checkout.html?courseId=...]
    B --> C[Optional: Apply Referral -> GET /api/auth/referral/:code]
    C --> D[Click Pay Securely -> POST /api/payments/create-order]
    D --> E[Server computes price + 18% GST - discount]
    E --> F{Razorpay Configured?}
    F -->|Yes| G[Open Razorpay Checkout Modal]
    F -->|Demo Flag True| H[Browser confirm Demo Checkout]
    F -->|Neither| I[503 Gateway Not Configured - STOPS]
    G --> J[POST /api/payments/verify with HMAC signature]
    H --> J
    J --> K{Timing-Safe Signature Valid?}
    K -->|No| L[400 Invalid Signature]
    K -->|Yes| M[Enroll uid in course, +1 enrolled, save payments doc]
    M --> N[Redirect to course-details.html?id=...]
```

### 1.3 Learning, Quiz & Certificate Issuance Flow
```mermaid
flowchart TD
    A[course-details.html?id=courseId] --> B[Select Lesson & Play Video]
    B --> C[Save timestamp / Complete Lesson -> PUT /api/courses/:id/progress]
    C --> D[Take Final Quiz -> quiz.html?courseId=...]
    D --> E[GET /api/quizzes/:courseId/questions]
    E --> F[Submit Answers -> POST /api/quizzes/submit]
    F --> G[Server grades answers -> Save quizResults & update leaderboard]
    G --> H{score >= 40%?}
    H -->|No| I[quiz-result.html shows Retake Quiz]
    H -->|Yes| J[Request Cert -> POST /api/certificates/request]
    J --> K[Status: pending_approval]
    K --> L[Admin clicks Approve -> POST /api/certificates/:id/unlock]
    L --> M[Generate A4 PDF + Embedded QR -> Status: unlocked]
    M --> N[Student downloads PDF / Employer verifies on verify-certificate.html]
```

---

## 2. Step-by-Step Analysis of All 14 Target Workflows (Where They Succeed or Stop)

| # | Workflow | Current Implementation Path | Where It Stops, Breaks, or Has Gaps |
| :--- | :--- | :--- | :--- |
| 1 | **Registration to Login** | `signup.html` -> `auth.js` -> `POST /api/auth/register` -> `complete-profile.html` -> `dashboard.html` | **Stops/Gaps:** No email verification step; referral codes (`FIRSTNAME` + 3 phone digits) are not guaranteed unique; live Firebase Auth unverified in browser. |
| 2 | **Student Onboarding** | `complete-profile.html` collects phone & referral code, saves via `PUT /api/auth/profile` | **Gap:** WhatsApp checkbox (`complete-profile.html:112`) is collected in UI only and never persisted to Firestore or linked to WhatsApp API. |
| 3 | **Course Discovery to Enrollment** | `index.html` / `courses.html` -> search/category filter -> `checkout.html` | **Gap:** No dedicated pre-purchase syllabus preview page; Preview button opens `course-details.html` showing an "Enroll Now" gate without module outline preview. |
| 4 | **Payment to Course Access** | `checkout.html` -> `create-order` -> Razorpay modal -> `verify` -> unlock | **Stops in current `.env`:** `backend/.env` lacks `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET`, and `ALLOW_DEMO_PAYMENTS` is unset (`false`), so live checkout returns `503` until Razorpay keys or demo flag are set. No webhook fallback if browser closes before `verify`. |
| 5 | **Course Enrollment to Completion** | `dashboard.html` -> `course-details.html` -> mark lessons complete -> quiz | **Gap:** Completion percentage uses completed lessons, while quiz is accessible anytime regardless of lesson completion; no completion celebration state. |
| 6 | **Video Learning to Progress Tracking** | `course-player.js:142-154` saves `timeupdate` every 5s -> `PUT /api/courses/:id/progress` | **Breaks:** `course-player.js:91-92` sets `videoEl.currentTime` immediately before `loadedmetadata`, so browser video resume seeks fail or reset to `0`. |
| 7 | **Assignment Submission to Evaluation** | **Not Implemented** | **Stops immediately:** No UI, API route, file upload, or grading table exists. |
| 8 | **Quiz Participation to Results** | `quiz.html` -> `quiz-engine.js` -> `POST /api/quizzes/submit` -> `quiz-result.html` | Works cleanly in backend integration tests; **gap:** no countdown timer and admin UI only lets admin add 1 question (`add-course.html:116-135`). |
| 9 | **Course Completion to Certificate** | `quiz-result.html` -> `request` -> admin `unlock` -> `certificate.html` -> `verify-certificate.html` | Works cleanly in backend integration tests; **gap:** PDF saved to local disk (`certificates/generated/`) instead of cloud storage (relies on on-demand regeneration if container restarts). |
| 10 | **Instructor Course Creation to Publication** | **No Instructor Portal;** Admins use `admin-panel/add-course.html` | **Stops for non-admin instructors:** Separate instructor accounts get `403 Forbidden`; no draft-submit-for-approval flow; edit replaces modules if starter lesson filled. |
| 11 | **Admin Approval Workflow** | `admin-dashboard.html` & `certificates.html` -> `POST /api/certificates/:id/unlock` | Works for certificates; **missing** for course approvals and instructor approvals. |
| 12 | **Notification Delivery** | Admin posts in `admin-dashboard.html` -> Firestore `announcements` -> `dashboard.html` `onSnapshot` | **Gap:** Works only for global announcements while student has `dashboard.html` open; no transactional notifications (cert unlocked, payment receipt) or email/push notifications, and requires Firestore read permissions. |
| 13 | **Password Recovery** | `forgot-password.html` -> `auth.js:155-178` -> Firebase `sendPasswordResetEmail` | Implemented via Firebase Auth SDK; unverified live in browser. |
| 14 | **Support Request Resolution** | `index.html` `#contact-form` -> `POST /api/contact` -> stored in Firestore `contacts` | **Stops after submission:** No admin UI reads `contacts`, no ticket ID is emailed, and no reply/resolution workflow exists. |
