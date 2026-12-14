# SkillTrix — UI/UX Redesign Phase 1: Live Firestore Database Correction Proposal

**Status:** **Proposal Only (No Production Writes Executed)**  
Per Phase 1 safety constraints, **zero live Firestore documents in `skilltrix-afc26` were altered, unpublished, merged, or deleted.** During Phase 1, the UI/UX codebase was fortified defensively against legacy data anomalies (gradient fallbacks, DOM-paste description scrubbing, `"Curriculum Pending"` banners, admin `"Duplicate Title"` advisory pills, honest `"New Track"` badges when `reviewsCnt === 0`). The permanent cleanup below requires explicit owner approval and execution via Admin SDK.

---

## 1. Documented Anomalies Observed in Live Firestore (`courses`, Read-Only Audit Baseline)

Reference evidence from [07_COURSE_EXPERIENCE_AUDIT.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/07_COURSE_EXPERIENCE_AUDIT.md) across **11 live published course documents**:

1. **Possible Duplicate Course Pairs (`3` Pairs — `6` of `11` Cards):**
   - Pair A: `"Canva Graphic Design Masterclass"` — `course_1773391652110` vs `course_canva` (varying instructor prefixes `"Naveen"` vs `"K. Naveen"`).
   - Pair B: `"Complete Web Development: HTML, CSS & JavaScript"` — `course_1773391733663` vs `course_webdev` (`"Joel"` vs `"K. Joel"`).
   - Pair C: `"Complete Python Programming for Beginners"` — `course_1773391816846` vs `course_python` (`"Surya Kumar"` vs `"Surya Kiran"`).
   - *Rule Applied:* Do **not** merge automatically based on matching title alone; verify existing student `enrolledCourses` / payment orders referencing either ID before migrating or archiving the older duplicate to `status: "Draft"`/`"Archived"`.

2. **Incorrect Category Assignments (`7` Courses Misfiled):**
   - `6` non-mobile courses carry `category: "Mobile Dev"`:
     - `Canva Graphic Design Masterclass` → should move to **`Design`**
     - `Complete Python Programming` → should move to **`Programming`**
     - `Complete MS Office & Basic Computer Training` → should move to **`General`** (or Office Productivity)
     - `C Programming for Beginners` → should move to **`Programming`**
     - `AI Tools Masterclass` → should move to **`AI Tools`**
     - `Java programming` → should move to **`Programming`**
   - `"Python Fundamentals"` (`rkrJDhj1UFpVARMD1Zn9`, Free) carries `category: "Web Dev"` → should move to **`Programming`**.

3. **Polluted Admin DOM Text Pasted Into Description:**
   - `"Python Fundamentals"` (`rkrJDhj1UFpVARMD1Zn9`, `price: 0`) holds an `865`-character `description` starting `"SkillTrix Logo ADMIN Dashboard Courses Assignments Students Certificates..."` pasted from the admin page.
   - *Proposal:* Replace `description` with an authentic summary explaining Python variables, control flow, functions, and data structures.

4. **Zero Curriculum Modules Across Live Catalog (`11` of `11` Documents):**
   - All `11` live Firestore course documents presently have `modulesCount: 0` (`modules: []`), `hasThumbnailUrl: false`, and `hasGoogleMeetLink: false`.
   - *Proposal:* Until instructors upload real video/reading modules in `add-course.html` (which now validates `modules` >= 1 lesson), either populate real starter lessons or move unpopulated paid courses to `status: "Draft"` so only ready tracks remain `Published`. *(Backend & UI now show `"Curriculum Pending"` and block paid order creation on `0`-lesson courses safely in the meantime).*

5. **Unsupported Enrollment Counters, Ratings & Legacy Theme Classes:**
   - Legacy IDs (`course_webdev`, `course_python`, `course_canva`) carry elevated legacy numbers (`1200`, `930`, `850` enrolled; `410`, `275`, `320` reviews) and old classes `bg-grad-blue` / `bg-grad-green` / `bg-grad-teal`.
   - Newer course docs hold unverified rating floats (`4.9`/`5.0`) while `reviewsCnt` is `0`! Frontend cards now hide ratings unless `reviewsCnt > 0 && rating > 0`, and backend `getPlatformStats()` ignores `reviewsCnt === 0`.
   - *Proposal:* Audit and reset unverified seed counters (`rating: 0`, `reviewsCnt: 0`, `enrolled`: actual roster count) and normalize theme classes (`bg-indigo`, `bg-emerald`, `bg-rose`) alongside curriculum population.

---

## 2. Recommended Safe Owner Execution Plan (Before Commercial Launch)

1. Take a timestamped JSON export backup of Firestore `courses`, `students`, and `payments` using Firebase Admin SDK.
2. Query `students.enrolledCourses` and `payments.courseId` for any references to duplicate IDs (`course_webdev`, `course_python`, `course_canva`, `course_177339*`).
3. Reassign `enrolledCourses` (if any non-test user holds them) cleanly in a batch transaction, then move unpopulated/superseded duplicates to `status: "Draft"`.
4. Fix the `7` category fields, clean `rkrJDhj1UFpVARMD1Zn9.description`, and author real `modules` + `lessons` via the upgraded [add-course.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/admin-panel/add-course.html) curriculum builder before enabling public purchases.
