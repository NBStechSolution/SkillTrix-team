# SkillTrix — Phase 7: Course Discovery, Catalog & Course Detail Experience Audit

**Inspected Files:** [courses.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/courses.html), [courses-list.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/courses/courses-list.js), [courses.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/scripts/courses.js), [course-card.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/course-card.js), [course-details.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/course-details.html), [course-player.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/courses/course-player.js), [checkout.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/checkout.html)  
**Screenshots Examined:** [live-courses-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-courses-1440x900-light.png), `live-courses-1440x900-dark.png`, [live-courses-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-courses-375x812-light.png), [live-course-details-guest-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-course-details-guest-1440x900-light.png), [mock-checkout-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-checkout-1440x900-light.png)

---

## 1. Live Firestore Course Catalog Integrity Audit (Read-Only Query on `11` Courses)

Direct read-only inspection of live Firestore (`courses` collection) revealed severe catalog hygiene defects that destroy user trust on `courses.html` and `index.html`:

| Defect Category | Exact Live Evidence Observed | User Impact |
|---|---|---|
| **3 Duplicate Course Pairs (`6` of `11` cards!)** | 1) `"Canva Graphic Design Masterclass"` (`course_1773391652110` vs `course_canva`)<br>2) `"Complete Web Development: HTML, CSS & JavaScript"` (`course_1773391733663` vs `course_webdev`)<br>3) `"Complete Python Programming for Beginners"` (`course_1773391816846` vs `course_python`) | Users scroll through identical courses at the same price with different instructor prefixes (`Naveen` vs `K. Naveen`, `Joel` vs `K. Joel`, `Surya Kumar` vs `Surya Kiran`) and contradictory stats! |
| **6 Non-Mobile Courses Miscategorized Under `"Mobile Dev"`** | `Canva Graphic Design Masterclass`, `Complete Python Programming`, `Complete MS Office & Basic Computer Training`, `C Programming for Beginners`, `AI Tools Masterclass`, and `Java programming` all carry `category: "Mobile Dev"`; `"Python Fundamentals"` carries `category: "Web Dev"`. | Clicking `"Mobile Dev"` filter shows Excel/Canva/Python/C/Java instead of Flutter/Android/iOS; clicking `"Design"` hides the second Canva course! |
| **Polluted Admin DOM Pasted as `"Python Fundamentals"` Description** | Course `rkrJDhj1UFpVARMD1Zn9` (`price: 0`) holds an **`865`-character description** beginning `"SkillTrix Logo ADMIN Dashboard Courses Assignments Students Certificates..."` (literally copy-pasted from the Admin Add-Course DOM!). | Card #4 (`live-courses-375x812-light.png` & `live-index-1440x900-light.png`) inflates vertically to ~3x normal card height, distorting every row! |
| **Empty Curricula Across Entire Live Catalog** | **`modulesCount: 0` (`0` modules, `0` lessons)** on **all `11` live Firestore courses**; `hasThumbnailUrl: false` on **all `11`**; `hasGoogleMeetLink: false` on **all `11`**. | Paid or free enrollment drops students onto an empty course player (`P0`). |
| **Inflated Legacy Counters & Broken Gradients** | `course_webdev`, `course_python`, `course_canva` hold undefined gradient keys (`bg-grad-blue`, `bg-grad-green`, `bg-grad-teal`) paired with large legacy counts (`1200`/`930`/`850` enrolled, `410`/`275`/`320` reviews), whereas newer courses show `0` enrolled and `(0)` reviews alongside fake `4.9`/`5.0` ratings on cards! | Top 3 cards render **white-on-white unreadable headers** in light mode, and displaying `4.9 (0)` next to `1 learners` reads as synthetic filler. |

---

## 2. UI, Filtering & Journey Issues (`courses.html` -> `course-details.html` -> `checkout.html`)

1. **Guest `"Preview"` Dead-End Redirect (`P0` / `UIX-001`):**
   - `course-card.js` renders a secondary `"Preview"` link pointing to `course-details.html?id=<courseId>` for logged-out guests.
   - However, [course-player.js:11](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/courses/course-player.js#L11) calls `await requireAuth()` unconditionally before fetching any public course overview, **immediately redirecting prospective buyers to `login.html`** (`live-course-details-guest-1440x900-light.png`). Guests cannot inspect curriculum modules, instructor bio, prerequisites, learning outcomes, or reviews prior to signing up!
2. **Broken `.section-header.center` & Tiny Filter Controls (`courses.html:28,57`):**
   - `.section-header.center` renders pill, H1/H2, and subtitle side-by-side horizontally on desktop (`live-courses-1440x900-light.png`).
   - `.catalog-chips` (`role="tablist"`) lacks `role="tab"` on child `<button>` chips (`axe` **CRITICAL** `aria-required-children`) and chips measure `30px` tall on `375px` mobile (`smallTargets375`).
   - Filter bar dropdowns (`All Categories`, `Most Popular`) lack price filters (`Free vs Paid`), difficulty level filter, or active filter reset chip (`Clear Filters`), and wrap awkwardly on `375px` (`live-courses-375x812-light.png`).
3. **Hold-State Checkout UX (`checkout.html:160-163`, `mock-checkout-1440x900-light.png`):**
   - Free checkout path (`basePrice <= 0`) works cleanly when clicked (`Enroll Free Now`).
   - For paid courses when payments are paused (`!gatewayConfig.available`), the button disables while keeping bright mint green fill + white centered wrapped text (`Online Payments Temporarily On Hold`) with poor contrast and no `"Browse Free Courses"` escape hatch button.

---

## 3. Recommended Course Discovery, Card & Course Detail Architecture

1. **Two Distinct Public Routes / Modes (Clean Separation):**
   - Keep `courses.html` for Catalog Discovery with Search, Category (`role="tab"`), Price (`All / Free / Paid`), Level (`Beginner / Intermediate`), and Sort (`Popular / Highest Rated / Price Low–High`).
   - **Split Public Syllabus vs Enrolled Player:** Let `course-details.html` render an authentic **Public Course Landing View** for guests & non-enrolled students (Hero summary, Instructor bio card, **What You'll Learn** bullets, **Prerequisites**, **Expandable Read-Only Syllabus Preview** showing module/lesson counts + locked/free-preview badges, Student Reviews, QR Certificate info, and sticky Price/Enroll CTA card) and switch seamlessly to the focused **Enrolled Player** (`player.html` or `?mode=learn` once authenticated + enrolled).
2. **Standardized Course Card (`course-card.js` & CSS):**
   - Fix `bg-grad-*` CSS variables/fallbacks and create `6` category-distinct SVG cover templates (`Web`, `AI & Data`, `Design`, `Mobile`, `Systems/C/Java`, `Office/Career`).
   - Clamp title (`-webkit-line-clamp: 2`) and description (`-webkit-line-clamp: 2`) for uniform grid baselines.
   - Replace synthetic `4.9 (0)` badges with `"New Release"` pill when `reviewsCnt === 0`; add Wishlist toggle icon + Difficulty/Duration metadata pill (when populated in Firestore).
3. **Database Cleanup Recommendation *(Manual Admin / Data Hygiene Follow-up — Do Not Edit Live DB Unsolicited)*:** Merge/archive the `3` duplicate legacy entries, assign proper categories (`Data Science`, `Design`, `Programming`, `Office Productivity`), clean the `"Python Fundamentals"` description, and attach real starter video/syllabus modules.
