# SkillTrix — Phase 15: End-to-End User Journeys & Flow Diagrams

**Verification Basis:** Verified by running isolated `mockStore` Chromium journeys (`127.0.0.1:5099`), public guest live journeys (`127.0.0.1:5051`), and complete DOM/JS handler inspection across all `30` HTML pages.

---

## 1. Master Journey Health Table (`10` Core End-to-End Flows)

| # | User Journey | Verification Mode | End-to-End Status | Exact Stopping / Friction Point |
|---|---|---|---|---|
| 1 | Visitor -> Signup -> Profile -> Dashboard | Live auth UI + Mock dashboard | **Works w/ Friction** | Dual logo repetition on signup; `complete-profile.html:46` makes WhatsApp updates checkbox **`required`**; new dashboard lacks onboarding quick-start action card; cold-start `studentController.js:16` mismatch risk if `/courses` wasn't seeded. |
| 2 | Visitor -> Discover Course -> Course Details | Live Server (`127.0.0.1:5051`) | **BROKEN (`P0`)** | Guests hit `6` duplicates + `6` miscategorized courses + broken `bg-grad-*` white cards + `"Python Fundamentals"` DOM text dump; clicking `"Preview"` immediately redirects guest to `login.html` (`course-player.js:11`). |
| 3 | Student -> Free Enrollment -> Start Learning | Mock (`5099`) & Live DB audit | **Works on Mock / Empty on Live (`P0`)** | Free Enroll button works smoothly (`course-card.js:88` / `checkout.html:143`); once opened, all `11` live Firestore courses currently contain **`modulesCount: 0`** (empty curriculum!). |
| 4 | Student -> Resume Learning -> Complete Course | Mock Student (`5099`) | **Partial** | Speed/shortcuts/resume UI works cleanly once modules exist; mobile buries Curriculum ~`2,500px` at page bottom; manual `"Save Notes"` only; `course-player.js:619` contains duplicate dead `loadAssignments()` paste. |
| 5 | Student -> Quiz -> Results -> Certificate Request | Mock Student (`5099`) | **Working (Needs Polish)** | Smooth MCQ flow + progress bar + circular `88%` result + certificate trigger (`quiz-engine.js`, `quiz-result.js`). Missing question jump palette, answer review explanations, and option to retake passed low scores (`45%`). |
| 6 | Admin -> Certificate Approval -> Student Download | Mock Admin & Student (`5099`) | **Working (UX Polish)** | `certificate-unlock.js` cleanly unlocks & triggers PDFKit export; lacks filter tabs (`Pending | Issued`), search, and visible Issue Date / Verify URL on web view (`certificate.html`). |
| 7 | Public Visitor -> Certificate Verification | Live Server (`5051`) | **Working Cleanly** | `verify-certificate.html` loads cleanly (`0` `axe` Light/Dark issues!), supports `?certId=` URL params; empty state could include visual verification guide. |
| 8 | Admin -> Create Course -> Add Lessons -> Publish | Mock Admin (`5099`) | **High Friction + Critical A11y (`P0`)** | Form spans `4,860px` vertically on edit without accordion/wizard; critical `select-name` A11y violation on `#courseCategory` & dynamic quiz selects; paste/DOM sanitation absent. |
| 9 | Admin / Instructor -> Live Class -> Student Participation | Mock Multi-Role (`5099`) | **Partial** | Canvas whiteboard + socket chat + live polls (`admin` launch) work; mobile wraps `"Width:"` label awkwardly; zero audio/video/WebRTC/recording controls; dark chat username contrast fails `axe`. |
| 10 | Student -> Support Request -> Admin Response | Live Footer + Mock Admin (`5099`) | **One-Way Only (`P2`)** | Visitor/student submits inquiry (`index.html` -> `POST /api/contact`); Admin sees row & clicks `Mark Resolved` (`support.html`), but zero reply email/ticket message thread reaches the requester! |

---

## 2. Mermaid End-to-End Journey Maps (Highlighting Friction & Breaks)

### Journey A: Course Discovery, Preview & Enrollment (Light Red = Broken / High Friction)

```mermaid
flowchart TD
  A["Visitor opens index.html / courses.html"] --> B["Sees 11 live cards: 3 duplicates, bg-grad white headers, DOM text card"]
  B --> C{"Clicks Card CTA?"}
  C -->|Clicks 'Preview'| D["Opens course-details.html?id=..."]
  D --> E["BROKEN P0: course-player.js:11 calls requireAuth()"]
  E --> F["Bounced unexpectedly to login.html!"]
  C -->|Paid Course -> 'Enroll Now'| G["login.html -> checkout.html"]
  G --> H["Hold State Banner + low-contrast disabled 'On Hold' button (no Free-Course escape CTA)"]
  C -->|Free Course -> 'Enroll Free'| I["POST /api/courses/:id/enroll -> Enters Player"]
  I --> J["LIVE DB GAP P0: modulesCount = 0 on all 11 courses (Empty Player)"]

  style E fill:#FFE4E6,stroke:#E11D48,color:#881337
  style F fill:#FFE4E6,stroke:#E11D48,color:#881337
  style J fill:#FFE4E6,stroke:#E11D48,color:#881337
  style B fill:#FEF3C7,stroke:#D97706,color:#78350F
```

### Journey B: Student Learning -> Assessment -> Certificate -> Verification

```mermaid
flowchart LR
  S1["Dashboard (375px mobile: .ai-btn covers KPI #3; nav clips to 2 pills)"] --> S2["Course Player (Mobile: Curriculum buried 2,500px at bottom)"]
  S2 --> S3["Lessons + Manual Notes + Assignments"]
  S3 --> S4["Final Quiz (quiz.html: Clean card, no jump palette)"]
  S4 --> S5["Quiz Result (quiz-result.js: Circular %, no answer review)"]
  S5 --> S6["Certificate Requested -> Admin unlocks in certificates.html"]
  S6 --> S7["Student Views / Downloads PDF (certificate.html: lacks issue date text)"]
  S7 --> S8["Employer Verifies ID (verify-certificate.html - Cleanest live UX!)"]
```

### Journey C: Admin Course Authoring -> Publishing & Support Triage

```mermaid
flowchart TD
  AD1["Admin Sidebar (desktop: white 'ADMIN' pill clipped)"] --> AD2["Manage Courses (375px: table headers clipped at 'E')"]
  AD2 --> AD3["add-course.html (4,860px vertical wall + CRITICAL unlabeled <select>)"]
  AD3 --> AD4["Publishes Course -> No preview modal / autosave"]
  AD1 --> AD5["Payments Ledger (maps 'captured' -> red .stx-pill-danger badge!)"]
  AD1 --> AD6["Support Leads (Mark Resolved updates table only; no student email reply UX)"]
```
