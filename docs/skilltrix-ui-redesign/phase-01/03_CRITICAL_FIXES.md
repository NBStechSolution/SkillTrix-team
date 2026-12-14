# SkillTrix — UI/UX Redesign Phase 1: Critical Fixes (`UIX-001`, `UIX-002`, `UIX-003`) & Integrity Hardening

---

## 1. `UIX-001` — Guest Course Syllabus Preview & 4-Role Separation

### Previous Bug
Clicking `"Preview"` on any course card while signed out redirected guests straight to `login.html` because [course-player.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/courses/course-player.js) called `await requireAuth()` unconditionally at boot.

### Implemented Architecture
1. **Backend Overview & Media Gating ([courseController.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/controllers/courseController.js)):**
   - Added `toPublicCoursePayload()` + updated `getCourseById()` so public and non-enrolled requests (`GET /api/courses/:id` via optional token resolution) return public metadata (`title`, `description`, `instructor`, `category`, `price`, `outcomes`, `usableLessonCount`, `curriculumAvailable`, `isEnrolled: false`) and read-only module/lesson structure (`title`, `duration`, `type`, `summary`) while **stripping `videoUrl` and `notesUrl`**.
   - Enrolled students (`isEnrolled === true`) and administrators (`admin` / `superadmin`) receive full protected `videoUrl` and `notesUrl` fields. Draft courses remain invisible (`404`) to guests and regular students.
2. **Frontend 4-Role Rendering ([course-details.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/course-details.html), [course-player.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/courses/course-player.js)):**
   - Replaced blocking `requireAuth()` with optional `waitForAuthUser()` session detection; updated top bar link to toggle `"Log In"` vs `"Dashboard"`.
   - **Guest & Non-Enrolled Views:** Render public course outcomes (`#course-outcomes-panel`), locked syllabus outline with durations, student reviews, and role-appropriate actions (`Log In to Enroll` w/ `?redirect=...` URL preservation for guests; direct `Enroll Free` or `checkout.html?courseId=...` for signed-in non-enrolled learners). Added `[hidden] { display: none !important; }` to [base.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/base.css) so guest/preview mode cleanly hides playback controls, focus timer, cloud notes, and review submission form.
   - **Enrolled & Admin Views:** Unlock lesson player, resume timestamps, cloud notes, assignments, quiz CTA, and `"Admin: Edit Course"` pill when `role` is admin/superadmin. Fixed duplicate `loadAssignments()` and duplicate `reviewsListEl` / `loadReviews()` blocks in `course-player.js`.
3. **Verification:** Verified via automated integration tests in [phase1.redesign.test.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/tests/phase1.redesign.test.js) and isolated Chromium guest preview checks (`guestStayedOnCourseDetails: true`, `guestSeesEnrollBtn: true`, `guestVideoSrcEmpty: true`).

---

## 2. `UIX-002` — Empty Course Publishing Guard & `Curriculum Pending` UX

### Previous Bug
Incomplete courses or pasted admin interface DOM could be saved with `status: "Published"` and `0` lessons, and checkout allowed creating orders for courses missing usable content.

### Implemented Architecture
1. **Strict Backend Publish Validation ([courseController.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/controllers/courseController.js)):**
   - Implemented `isValidLessonMediaUrl()`, `isUsableLesson()`, `countUsableLessons()`, `hasUsableCurriculum()`, `looksLikePastedAdminDom()`, and `validateCourseForPublish()`.
   - Publishing requires valid title, >=10-char clean description (rejecting pasted Admin UI DOM markers), valid category, valid instructor, non-negative price, >=1 module, and >=1 usable lesson (valid URL for `video`/`resource`, >=10-char summary for `article`).
   - Incomplete courses explicitly targeting `Published` return HTTP `400` with `validationErrors`; incomplete courses with omitted status fail closed to `Draft`; explicit `Draft` saves are allowed.
   - `updateCourse` validates merged state whenever the resulting status is `Published`, blocking empty draft promotion.
2. **Checkout Guard ([paymentController.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/controllers/paymentController.js) & [checkout.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/checkout.html)):**
   - `createOrder` returns HTTP `400` (`Curriculum Unavailable`) when a published course lacks usable lessons.
   - `checkout.html` displays a `"Curriculum Pending"` alert banner and disables purchase when `lessonCount === 0`.
3. **Admin & Catalog Visibility ([add-course.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/add-course.html), [add-course.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-js/add-course.js), [manage-courses.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/manage-courses.html), [course-card.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/course-card.js)):**
   - Removed `DEFAULT_SAMPLE_VIDEO = BigBuckBunny.mp4` auto-fill; added `"Save as Draft"` button (`#save-draft-btn`), lesson `Content Type` (`video`, `article`, `resource`), and accessible `#course-validation-summary` error box (`role="alert"`, focusable).
   - Existing legacy Firestore courses remain untouched; public/admin cards render `"Curriculum Pending"` badge and `"Preview Overview"` fallback whenever `!curriculumAvailable`.

---

## 3. `UIX-003` — Course Builder Form Accessibility

### Previous Bug
`axe-core` flagged **CRITICAL `select-name`** violations on `#courseCategory` and every dynamic quiz `Correct Option` dropdown (`3` violations on Create, `7` on Edit).

### Implemented Architecture
- Added explicit `for="..."` attributes matching every static input, select, and textarea `id`, plus visual asterisk + `aria-required="true"` indicators in [add-course.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/add-course.html).
- Refactored `createLessonCard()` and `createQuizQuestionCard()` in [add-course.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/admin-js/add-course.js) with deterministic monotonic prefixes (`lesson_${n}_*`, `question_${n}_*`) binding `<label for>` to `_mod`, `_title`, `_type`, `_dur`, `_url`, `_sum`, `_q`, `_o0`..`_o3`, and `_correct`, eliminating duplicate IDs and unnamed selects.
- Verified with **`0` `axe-core` violations** on both `mock-admin-add-course` and `mock-admin-edit-course` (Light & Dark) plus automated HTML/JS label assertions in [phase1.redesign.test.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/tests/phase1.redesign.test.js).

---

## 4. `UIX-012` — Removal of Misleading Public Placeholders

- Removed static `50+`, `10k+`, `4.9/5` hero counters (`index.html`), replacing with dynamic live hydration and honest `AvgRating: null` (`"New"` / `"New Track"`) when courses lack verified reviews ([publicController.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/controllers/publicController.js)).
- Removed `BigBuckBunny.mp4` modal embed (`#demo-modal`) and hardcoded testimonials (`Aarav Kulkarni`, `Priya Sharma`), replacing with structured walkthrough cards and the 3-step `#workflow` architecture section.
