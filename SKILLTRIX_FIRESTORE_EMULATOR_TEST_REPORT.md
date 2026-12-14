# SkillTrix Firebase Firestore Emulator Security Rules Test Report

**Report Date:** December 13, 2026  
**Emulator Project ID:** `demo-skilltrix` (completely isolated from production `skilltrix-afc26`)  
**Firestore Emulator:** `127.0.0.1:8080` (`pid: 30526`)  
**Emulator Hub / UI:** `127.0.0.1:4400` / `http://127.0.0.1:4000`  
**Rules File Tested:** `edtech-platform/firestore.rules` (150 lines, loaded directly into `demo-skilltrix`)  
**Payment Status:** Intentionally On Hold (`ALLOW_DEMO_PAYMENTS=false`, `ALLOW_PAYMENT_HOLD_ENROLL=false`)  
**Live Deployment Status:** Not deployed (local verification only)

---

## 1. Emulator Connectivity & Execution Summary

| Verification Stream | Environment | Total Tests | Passed | Failed | Skipped | Duration | Command |
|---|---|---|---|---|---|---|---|
| **Firebase Firestore Emulator Suite** | Real Local Emulator (`demo-skilltrix` at `127.0.0.1:8080`) | `5` suites (covering `8+` role contexts & `21+` collections) | `5` | `0` | `0` | `2667.71 ms` | `npm --prefix edtech-platform/backend run test:emulator` |
| **Backend Automated Regression Suite** | Isolated Node Test Runner (`mockStore.js`) | `24` | `24` | `0` | `0` | `4549.16 ms` | `node --test edtech-platform/backend/tests/*.test.js` |
| **JavaScript Syntax Check** | All workspace `.js` files (excl. `node_modules`) | Exit `0` | All | `0` | `0` | — | `/usr/bin/find edtech-platform -name "*.js" -not -path "*/node_modules/*" -exec /usr/local/bin/node --check {} +` |

**Emulator Connectivity Verification (Pre-Test):**
- Verified `GET http://127.0.0.1:4400/emulators` returned HTTP `200`, hub at `127.0.0.1:4400`, UI at `127.0.0.1:4000`, logging at `127.0.0.1:4500`, and Firestore Emulator at `127.0.0.1:8080` (`pid: 30526`).
- Zero connections made to production Firebase (`skilltrix-afc26`) and zero production service account credentials used by the emulator test suite.

### Individual Emulator Test Suite Results (`demo-skilltrix`)
1. ✔ `Courses collection blocks guests/non-enrolled, hides draft & missing-status, and allows enrolled published + admin reads` (`543.45 ms`)
2. ✔ `Frontend onSnapshot real-time listeners work for announcements, leaderboard, and room-scoped live_chat` (`67.80 ms`)
3. ✔ `Live chat respects room membership across frontend queries while denying all client writes` (`250.85 ms`)
4. ✔ `Announcements, leaderboard, and reviews match frontend queries and keep reviews/writes locked down` (`198.12 ms`)
5. ✔ `Private, financial, legacy user, administrative, and unlisted collections deny all client reads & writes` (`1394.72 ms`)

---

## 2. User Role Permission Matrix (Emulator-Verified)

| Role Context | Custom Claims | Firestore Profile State | `courses` (Published / Enrolled) | `courses` (`Draft` / Missing `status`) | `live_chat` (`general`) | `live_chat` (Enrolled Published Room) | `live_chat` (Un-enrolled / Draft Room) | `announcements` | `leaderboard` | Private / Financial / `reviews` / `students` / `users` | Client Writes (Any Collection) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Guest** | None (`auth == null`) | None | **DENIED** | **DENIED** | **DENIED** | **DENIED** | **DENIED** | **DENIED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Authenticated Student** | None (missing claims) | `students/{uid}` (`role: 'student'`, no matching course) | **DENIED** | **DENIED** | **ALLOWED** | **DENIED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Enrolled Student** | None (missing claims) | `students/{uid}` (`enrolledCourses` includes course) | **ALLOWED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Non-enrolled Student** | None | `students/{uid}` (`enrolledCourses: ['course_other']`) | **DENIED** | **DENIED** | **ALLOWED** | **DENIED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Missing / Malformed Fields User** | None | Missing profile OR missing `role`/`enrolledCourses` OR non-list `enrolledCourses` | **DENIED** | **DENIED** | **ALLOWED** | **DENIED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Legacy Student** | None | `users/{uid}` (`role: 'student'`, `enrolledCourses` set; no `students/{uid}`) | **ALLOWED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Demoted Legacy User** | None | `students/{uid}` (`role: 'student', []`) overrides stale `users/{uid}` (`admin`, enrolled) | **DENIED** | **DENIED** | **ALLOWED** | **DENIED** | **DENIED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Legacy Admin** | None | `users/{uid}` (`role: 'admin'`; no `students/{uid}`) | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Admin (DB Role)** | None (missing claims) | `students/{uid}` (`role: 'admin'`) | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Super Admin (DB / Claim)** | `{ role: 'superadmin' }` or missing | `students/{uid}` (`role: 'superadmin'`) or claim | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |
| **Admin (`admin: true` Claim)** | `{ admin: true }` (missing `role` claim) | None required | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **ALLOWED** | **DENIED** | **DENIED** |

---

## 3. Collection Permission Matrix (Emulator-Verified)

| Collection | Client Read Rule | Client Write Rule | Backend Control | Emulator Status |
|---|---|---|---|---|
| `courses` | Admins OR (`Published`/`published` `status` + `courseId in enrolledCourses`). Guests, non-enrolled students, `Draft`, missing `status`, and non-string `status` **DENIED**. Public catalog metadata served strictly via Backend API allowlist. | **DENIED** | Admin SDK (`/api/courses`) | **Verified (Allowed + Denied cases)** |
| `announcements` | Authenticated signed-in users (`query(orderBy('timestamp','desc'), limit(10))` & `onSnapshot`). Guests **DENIED**. | **DENIED** | Admin SDK (`/api/admin/announcements`) | **Verified** |
| `live_chat` | Admins (`isAdmin()`) OR signed-in room members (`'roomId' in resource.data` + `'general'` or enrolled published course). Verified with `where('roomId','==',roomId).orderBy('timestamp','asc')` & `onSnapshot`. Malformed missing-`roomId` docs denied for non-admins. | **DENIED** | Socket.io Backend (`socketHandler.js`) | **Verified** |
| `leaderboard` | Public read (`query(orderBy('score','desc'), limit(20))` & `onSnapshot`). Backend writes non-PII display metrics only (`name`, `score`, `averageScore`, `rank`, `coursesCompleted`). | **DENIED** | Admin SDK (`resultModel.js` + `/api/leaderboard`) | **Verified** |
| `reviews` | **DENIED** (public course reviews served via Backend API `/api/reviews/course/:id` with `uid`/`email` stripped). | **DENIED** | Admin SDK (`/api/reviews`) | **Verified** |
| `students` | **DENIED** (server rules read via `exists()`/`get()` only; zero client exposure) | **DENIED** | Admin SDK | **Verified** |
| `users` | **DENIED** (legacy fallback read via rules `exists()`/`get()` only when `!hasStudentDoc()`) | **DENIED** | Admin SDK | **Verified** |
| `student_progress` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `student_notes` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `quizzes` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `quizResults` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `payments` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `paymentOrders` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `paymentWebhookEvents` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `certificates` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `directMessages` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `assignments` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `assignmentSubmissions` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `contacts` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `newsletter` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `settings` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| `counters` | **DENIED** | **DENIED** | Admin SDK | **Verified** |
| Unlisted paths (`{document=**}`) | **DENIED** | **DENIED** | — | **Verified** |

---

## 4. Rules Corrections & Application Compatibility Notes

1. **`live_chat` Admin Moderation & Missing-Field Resilience:**
   - Updated `match /live_chat/{messageId}` in [edtech-platform/firestore.rules](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/firestore.rules) to `allow read: if isAdmin() || ('roomId' in resource.data && canAccessChatRoom(resource.data.roomId));`.
   - **Verified Live in Emulator:** Admins can read full `live_chat` collections and inspect malformed docs missing `roomId`, while room-scoped `where('roomId', '==', roomId).orderBy('timestamp', 'asc')` frontend queries and `onSnapshot` listeners for enrolled students (`course_pub_paid`) and authenticated learners (`general`) continue succeeding without error and reject unauthorized rooms (`course_draft`, `course_missing_status`, un-enrolled courses).
2. **Backend Defense-in-Depth Consistency (Verified in Isolated Regression Suite, `24/24` Passing):**
   - `courseController.js` and `courseModel.js` enforce explicit `'Published'`/`'published'` status (`course_missing_status` returns `404` on HTTP detail & enroll) and project strictly approved public fields on `/api/courses` and un-enrolled `/api/courses/:id` (`videoUrl`, `googleMeetLink`, `syllabusLink` withheld unless enrolled or admin).
   - `reviewController.js` strips `uid` and `email` from public reviews, while `resultModel.js` & `quizController.js` restrict leaderboard entries to non-PII public fields.
   - `socketHandler.js` enforces room membership (`isAuthorizedForRoom`) and rejects unpublished course classrooms.

---

## 5. Files Modified / Added for Emulator Testing

1. [edtech-platform/firestore.rules](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/firestore.rules) — refined `live_chat` read check (`isAdmin() || ('roomId' in resource.data && ...)`).
2. [edtech-platform/backend/tests/emulator/firestore.rules.emulator.test.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/tests/emulator/firestore.rules.emulator.test.js) — dedicated Firebase Firestore Emulator (`demo-skilltrix`) rules test suite.
3. [edtech-platform/backend/package.json](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/package.json) & [edtech-platform/backend/package-lock.json](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/package-lock.json) — added `@firebase/rules-unit-testing@^5.0.2`, `firebase@^12.19.0` (`devDependencies`), and `"test:emulator"` script.
4. [edtech-platform/package.json](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/package.json) — added `"test:emulator"` script.
5. `SKILLTRIX_FIRESTORE_EMULATOR_TEST_REPORT.md` — this report.

---

## 6. Remaining Issues & Production Deployment Readiness

- **Rules Readiness:** `edtech-platform/firestore.rules` is **Emulator-Verified (`5/5` passed)** and safe to deploy manually (`firebase deploy --only firestore:rules` or via Firebase Console) whenever ready to transition production `skilltrix-afc26` off temporary restrictive rules. Not deployed automatically per instructions.
- **Unverified / Still Pending Manually:**
  - Headless Chrome automated UI/Console verification remains blocked externally by missing `DevToolsActivePort` on this host — test Auth UI flows manually in Chrome against the local server (`http://localhost:5051`).
  - Payments remain intentionally on hold (`ALLOW_DEMO_PAYMENTS=false`, `ALLOW_PAYMENT_HOLD_ENROLL=false`).
  - Live `skilltrix-afc26` Firestore still requires manual `role: "admin"` assignment on your admin user document and lesson/quiz population where needed.

---

## 7. Complete Final `edtech-platform/firestore.rules`

```
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null && request.auth.uid != null;
    }

    function hasStudentDoc() {
      return isSignedIn() &&
        exists(/databases/$(database)/documents/students/$(request.auth.uid));
    }

    function studentData() {
      return get(/databases/$(database)/documents/students/$(request.auth.uid)).data;
    }

    function hasLegacyUserDoc() {
      return isSignedIn() &&
        !hasStudentDoc() &&
        exists(/databases/$(database)/documents/users/$(request.auth.uid));
    }

    function legacyUserData() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
    }

    // Safely handle missing custom claims without throwing undefined property errors.
    function hasAdminTokenClaim() {
      return isSignedIn() && (
        ('role' in request.auth.token &&
          request.auth.token.role is string &&
          request.auth.token.role in ['admin', 'superadmin']) ||
        ('admin' in request.auth.token &&
          request.auth.token.admin is bool &&
          request.auth.token.admin == true)
      );
    }

    // Verify trusted server-managed roles; students/{uid} takes precedence over legacy users/{uid}.
    function isServerRoleAdmin() {
      return (
        hasStudentDoc() &&
        'role' in studentData() &&
        studentData().role is string &&
        studentData().role in ['admin', 'superadmin']
      ) || (
        hasLegacyUserDoc() &&
        'role' in legacyUserData() &&
        legacyUserData().role is string &&
        legacyUserData().role in ['admin', 'superadmin']
      );
    }

    function isAdmin() {
      return hasAdminTokenClaim() || isServerRoleAdmin();
    }

    // Require an explicit Published status; courses with missing status are never public.
    function isPublishedCourseData(data) {
      return data is map &&
        'status' in data &&
        data.status is string &&
        data.status in ['Published', 'published'];
    }

    function isEnrolledInCourse(courseId) {
      return isSignedIn() && (
        (
          hasStudentDoc() &&
          'enrolledCourses' in studentData() &&
          studentData().enrolledCourses is list &&
          courseId in studentData().enrolledCourses
        ) || (
          hasLegacyUserDoc() &&
          'enrolledCourses' in legacyUserData() &&
          legacyUserData().enrolledCourses is list &&
          courseId in legacyUserData().enrolledCourses
        )
      );
    }

    function canAccessChatRoom(roomId) {
      return isSignedIn() &&
        roomId is string && (
          roomId == 'general' ||
          isAdmin() ||
          (
            exists(/databases/$(database)/documents/courses/$(roomId)) &&
            isPublishedCourseData(get(/databases/$(database)/documents/courses/$(roomId)).data) &&
            isEnrolledInCourse(roomId)
          )
        );
    }

    // Real-time announcements listener in student dashboard (read-only for authenticated users)
    match /announcements/{announcementId} {
      allow read: if isSignedIn();
      allow write: if false;
    }

    // Real-time live-class chat listener (room-membership enforced; writes via Socket.io backend)
    match /live_chat/{messageId} {
      allow read: if isAdmin() || ('roomId' in resource.data && canAccessChatRoom(resource.data.roomId));
      allow write: if false;
    }

    // Public global leaderboard (non-PII display metrics only; writes via backend Admin SDK)
    match /leaderboard/{userId} {
      allow read: if true;
      allow write: if false;
    }

    // Direct course document reads contain paid video URLs/materials; restricted to enrolled learners
    // on explicitly Published courses and admins. Public course info is served via backend API only.
    match /courses/{courseId} {
      allow read: if isAdmin() || (isPublishedCourseData(resource.data) && isEnrolledInCourse(courseId));
      allow write: if false;
    }

    // Course reviews are served publicly via backend API without exposing student uid/email.
    match /reviews/{reviewId} {
      allow read, write: if false;
    }

    // Private, financial, and server-owned collections: strictly backend Admin SDK only
    match /students/{docId} { allow read, write: if false; }
    match /users/{docId} { allow read, write: if false; }
    match /student_progress/{docId} { allow read, write: if false; }
    match /student_notes/{docId} { allow read, write: if false; }
    match /quizzes/{docId} { allow read, write: if false; }
    match /quizResults/{docId} { allow read, write: if false; }
    match /paymentOrders/{docId} { allow read, write: if false; }
    match /payments/{docId} { allow read, write: if false; }
    match /paymentWebhookEvents/{docId} { allow read, write: if false; }
    match /certificates/{docId} { allow read, write: if false; }
    match /directMessages/{docId} { allow read, write: if false; }
    match /assignments/{docId} { allow read, write: if false; }
    match /assignmentSubmissions/{docId} { allow read, write: if false; }
    match /contacts/{docId} { allow read, write: if false; }
    match /newsletter/{docId} { allow read, write: if false; }
    match /settings/{docId} { allow read, write: if false; }
    match /counters/{docId} { allow read, write: if false; }

    // Default deny for any unlisted path
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```
