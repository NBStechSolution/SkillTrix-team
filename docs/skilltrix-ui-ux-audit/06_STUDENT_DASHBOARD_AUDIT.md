# SkillTrix — Phase 6: Student Dashboard & Workspace Audit

**Inspected Files:** [dashboard.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/dashboard.html) (`367` lines), [dashboard.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/dashboard.css), [pages.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/pages.css), [studentController.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/controllers/studentController.js)  
**Screenshots Examined:** [mock-dashboard-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-dashboard-1440x900-light.png), `mock-dashboard-1440x900-dark.png`, `mock-dashboard-768x1024-light.png`, [mock-dashboard-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/mock-dashboard-375x812-light.png), `mock-my-orders-1440x900-light.png`, `mock-profile-375x812-light.png`

---

## 1. Visual & Functional Component Audit (`dashboard.html`)

| Component | Location | Status | Observed Issues & UX Evaluation |
|---|---|---|---|
| **Left Navigation Sidebar (`aside.sidebar`)** | `dashboard.html` & `dashboard.css:47` | Broken Mobile Nav UX (`P1`) | Clean icon-labeled desktop sidebar (`Dashboard`, `Browse Courses`, `Live Class`, `Direct Messages`, `Leaderboard`, `Certificates`, `Orders & Invoices`, `Profile Settings`, `Logout`). On mobile (`<=768px`), `.sidebar-nav` flips to horizontal `overflow-x: auto` showing only `Dashboard` + `Browse Courses` on `375px` — hiding `6` core destinations off-screen with zero chevron/scroll hint! |
| **Top Greeting & Notification Bell (`#notification-bell`)** | `dashboard.html:18` | `axe` Serious A11y Violation | Greeting + `#notification-bell` with live badge (`0`) + Firestore `onSnapshot` listener (`announcements`). **`axe` violation (`label-content-name-mismatch`):** `aria-label="Notifications"` contradicts visible numeric text (`"0"`) without separating the count into a clean `aria-hidden`/screen-reader count (`aria-label="Notifications (0 unread)"`). |
| **KPI Row (`3` Stat Cards)** | `dashboard.html` | Data Race Bug + Mobile Overlap (`P1`) | Displays `Enrolled Courses`, `Completed Certificates`, `Average Quiz Score`. **Cold-Start Data Mismatch:** In `mock-dashboard-1440x900-light.png`, `Enrolled Courses` displayed `0` alongside `1` Completed Certificate & `88%` Avg Score because [studentController.js:16](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/backend/controllers/studentController.js#L16) fetches `getAllCourses()` before catalog seeding completes! **Mobile Visual Overlap:** At `375x812`, floating `.ai-btn` covers `"Average Quiz Score 88%"` directly! |
| **Enrolled Courses Grid / Empty State** | `dashboard.html` | Mixed Quality | Shows enrolled course cards when loaded (`Continue Learning` + progress %), or helpful `"Start your first course"` CTA linking to `courses.html` when empty. Wait-state uses plain text before cards mount (needs `skeletons.js` shimmer). |
| **Floating AI Study Assistant (`.ai-btn` / `.ai-chat-window`)** | `dashboard.html:99`, `pages.css:555-600` | Physical Overlap (`P1`) | Floating gradient circle (`60x60`) fixed at `bottom: 2rem; right: 2rem` overlaps KPI cards on `375px` viewports and displays an orphaned green presence dot in `mock-dashboard-375x812-light.png`. Only exists on `dashboard.html` (completely absent inside `course-details.html` where students actually watch lessons!). |
| **Orders & Invoices (`my-orders.html`)** | `my-orders.html:164` | Status Pill Bug + Contrast | Clean itemized invoice list & PDF invoice download button, but maps `captured` -> `.stx-pill-danger` (red!) failing `axe` light/dark contrast (`1` light node, `4` dark nodes including `.login-btn`). |
| **Profile & Account (`profile.html`)** | `profile.html` (`398` lines) | Functional but Long (`P2`) | Re-authentication flow for password changes (`auth/requires-recent-login`) and confirmation modal on account delete work properly! Mobile stacks `1,623px` vertically, buries `Billing & GST Invoices` below form save, and `Dashboard` back link replaces full nav. |

---

## 2. Student Dashboard Priority Restructuring (Action-First UX)

Right now, a logged-in student sees 3 static numbers and a grid without clear next steps or momentum feedback. The redesigned `dashboard.html` should surface:

1. **Above-the-Fold "Resume Learning" Hero Card (Implemented Priority #1):** Display the student's **most recently active course** (`lastLessonId` + exact resume timestamp from `student_progress`), lesson title, `X/Y` lessons progress bar, and one prominent **`Resume Lesson ->`** button (existing backend data already tracks `lastLessonId`, `timestamp`, and `progressPercent`!).
2. **Compact Metric Strip + Study Context:** Keep `Enrolled Courses`, `Certificates Earned`, and `Average Score` slim horizontally above/beside a clean **Next Meaningful Action** checklist (e.g., pending assignment due date, unlocked certificate ready to download, or quiz pass threshold).
3. **Upcoming / Active Live Room Card:** Consume the existing `announcements` / room status cleanly in a dedicated notification banner or header bell drawer rather than leaving empty KPI space.
4. **Proposed Future Habit & Engagement Widgets (Clearly Marked as Future Phase Work):**
   - *Daily Learning Streak & Weekly Goal Ring* (requires lesson-completion day-streak persistence in backend).
   - *Activity Calendar Heatmap* (30/90-day progress timeline).
   - *Recommended Next Track Strip* (category-aware upsell based on enrolled/completed courses).
   - *Embedded AI Study Assistant inside `course-details.html`* (docked tab instead of overlapping mobile floating FAB!).
5. **Responsive Mobile Navigation Architecture:** Replace the clipped horizontal `.sidebar-nav` strip with a **Mobile Hamburger Drawer + Bottom 4-Tab Bar (`Home`, `Catalog`, `Live`, `Profile`)**, matching commercial mobile LMS apps and immediately freeing the bottom-right from `.ai-btn` collisions (`padding-bottom: calc(76px + env(safe-area-inset-bottom))`).
