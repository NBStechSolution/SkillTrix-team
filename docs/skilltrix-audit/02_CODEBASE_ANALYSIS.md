# 02 — Complete Codebase Analysis (Phase 2)

## 1. Repository Metrics (Verified From Disk)

Exclusions applied per audit instructions: `node_modules/`, `.git/`, `package-lock.json`, `.DS_Store`, `certificates/generated/`, `uploads/`, and generated audit docs.

| Extension / Type | Files | Total Lines | Non-Empty Lines | Primary Purpose |
| :--- | ---: | ---: | ---: | :--- |
| `.js` | 75 | 5,862 | 5,146 | Backend API, DB models, services, tests, frontend modules, admin JS |
| `.html` | 25 | 3,499 | 3,238 | 17 student views + 8 admin views |
| `.css` | 3 | 689 | 590 | Design system (`main.css`), dashboard & dark mode overrides |
| `.md` | 6 | 353 | 271 | Root & platform READMEs, deployment guides, project report, cleanup guide |
| `.gitignore` | 1 | 135 | 101 | Ignore rules (`node_modules`, `.env`, `serviceAccountKey.json`, etc.) |
| `.json` | 2 | 50 | 50 | `edtech-platform/package.json` & `edtech-platform/backend/package.json` |
| `.example` | 1 | 21 | 17 | `.env.example` template |
| `.env` | 2 | 10 | 10 | Local environment configs (`edtech-platform/.env`, `edtech-platform/backend/.env`) |
| **Total** | **115** | **10,619** | **9,423** | Full repository source footprint |

---

## 2. Complete Project Folder Structure

```text
skilltrix-main/
├── .env.example
├── .gitignore
├── Git_Cleanup_Guide.md
├── README.md
└── edtech-platform/
    ├── .env                                  # (local env; 6 vars)
    ├── DEPLOYMENT.md
    ├── Deployment_Guide.md
    ├── Project_Report.md
    ├── README.md
    ├── package.json                          # Root wrapper manifest
    ├── server.js                             # Wrapper delegating to ./backend/server
    ├── simple-server.js                      # Standalone static HTTP server (PORT 3000)
    ├── admin-panel/
    │   ├── index.html                        # Redirect to admin-dashboard.html
    │   ├── admin-dashboard.html              # Overview stats, pending cert approvals, announcements
    │   ├── manage-courses.html               # Course table (edit/delete)
    │   ├── add-course.html                   # Create/edit course, starter lesson & quiz question
    │   ├── students.html                     # Searchable student database
    │   ├── payments.html                     # Razorpay transaction ledger
    │   ├── certificates.html                 # Pending/unlocked certificates & PDF download
    │   ├── reviews.html                      # Course review moderation
    │   └── admin-js/
    │       ├── admin-auth.js                 # Admin session guard, unlock & PDF download helpers
    │       ├── add-course.js                 # Course create/edit & quiz upsert form handler
    │       ├── student-manager.js            # Student search & table renderer
    │       └── certificate-unlock.js         # Certificate approval & download controller
    ├── backend/
    │   ├── .env                              # Backend local env (4 vars)
    │   ├── package.json                      # Canonical backend manifest + lockfile + node_modules
    │   ├── server.js                         # Express + Socket.io + static hosting (PORT 5000)
    │   ├── config/
    │   │   ├── database.js                   # Re-export wrapper to ./firebase.js
    │   │   ├── firebase.js                   # Firebase Admin init + test adapter injection
    │   │   └── seedData.js                   # 3 starter courses + 3 quizzes + ensureStarterCatalog()
    │   ├── middleware/
    │   │   ├── authMiddleware.js             # Firebase ID token verification (verifyToken)
    │   │   └── adminMiddleware.js            # Role verification against claims / students / users
    │   ├── routes/                           # 10 Express routers (auth, courses, quizzes, certs, payments, students, reviews, admin, messages, public)
    │   ├── controllers/                      # 10 domain controllers
    │   ├── services/
    │   │   ├── certificateGenerator.js       # PDFKit + embedded QR generator
    │   │   ├── paymentService.js             # GST/referral pricing, Razorpay & HMAC verification
    │   │   ├── qrGenerator.js                # Base64 PNG QR data URL generator
    │   │   ├── rankCalculator.js             # Score -> tier string wrapper
    │   │   └── socketHandler.js              # Authenticated Socket.io rooms, whiteboard, polls, DMs
    │   └── tests/
    │       ├── mockStore.js                  # In-memory Firestore + Auth test doubles
    │       └── platform.test.js              # 6 unit & HTTP integration tests (node:test)
    ├── certificates/generated/               # Runtime PDF output directory
    ├── database/                             # 8 Firestore data access modules
    │   ├── certificates/certificateModel.js
    │   ├── courses/{courseModel.js, modulesModel.js}
    │   ├── payments/paymentModel.js
    │   ├── quizzes/{quizModel.js, resultModel.js}
    │   ├── reviews/reviewModel.js
    │   └── students/studentProfile.js
    ├── frontend/
    │   ├── components/{course-card.js, footer.js, navbar.js, quiz-card.js, review-card.js}
    │   ├── pages/
    │   │   ├── certificates/{certificate-download.js, certificate-verify.js, certificate-view.js}
    │   │   ├── courses/{course-player.js, course-progress.js, courses-list.js}
    │   │   ├── home/{features-section.js, hero-section.js, popular-courses.js}
    │   │   └── quiz/{quiz-engine.js, quiz-result.js}
    │   ├── public/                           # 17 student/public HTML pages
    │   ├── scripts/{api.js, auth.js, config.js, courses.js, darkmode.js, leaderboard.js, payments.js, presence.js}
    │   └── styles/{darkmode.css, dashboard.css, main.css}
    ├── uploads/                              # Runtime static mount (currently empty)
    └── utils/{calculateRank.js, createQR.js, generateCertificateID.js, generateStudentID.js}
```

---

## 3. Dependencies, Entry Points & Configuration

### 3.1 Package Managers, Dependencies & Versions
Source: `edtech-platform/backend/package.json` & `edtech-platform/backend/package-lock.json` (and mirrored in `edtech-platform/package.json`):
- **Package Manager:** `npm` (Node v24.22.1 / npm 11.19.1 observed on host; `edtech-platform/backend/node_modules` installed; root `edtech-platform/node_modules` not installed).
- **Runtime Dependencies:**
  - `cors`: declared `^2.8.5`, installed `2.8.6`
  - `dotenv`: declared `^16.4.5`, installed `16.6.1`
  - `express`: declared `^4.19.2`, installed `4.22.3`
  - `express-async-handler`: declared `^1.2.0`, installed `1.2.0` (**Unused** — controllers use explicit `try/catch`)
  - `firebase-admin`: declared `^12.1.0`, installed `12.7.0`
  - `pdfkit`: declared `^0.15.0`, installed `0.15.2`
  - `qrcode`: declared `^1.5.3`, installed `1.5.4`
  - `razorpay`: declared `^2.9.4`, installed `2.9.8`
  - `socket.io`: declared `^4.7.5`, installed `4.8.4`
- **Dev Dependencies:**
  - `nodemon`: declared `^3.1.0`, installed `3.1.14`
- **Frontend CDN Libraries:**
  - Firebase Web SDK v10.9.0 (`https://www.gstatic.com/firebasejs/10.9.0/firebase-{app,auth,firestore}.js`)
  - Socket.io Client v4.7.5 (`https://cdn.socket.io/4.7.5/socket.io.esm.min.js`)
  - Razorpay Checkout (`https://checkout.razorpay.com/v1/checkout.js`)
  - Google Fonts (`Inter` 300, 400, 600, 700)
- **Build Tools:** None (no Vite/Webpack/Babel/TypeScript/ESLint/Prettier).

### 3.2 Entry Points
1. `edtech-platform/backend/server.js` — Primary Express + Socket.io + static server (`PORT = process.env.PORT || 5000`).
2. `edtech-platform/server.js` — Wrapper `require('./backend/server')` so `node server.js` from `edtech-platform/` starts the identical backend.
3. `edtech-platform/simple-server.js` — Standalone static HTTP server on `STATIC_PORT || 3000` (no API/Socket support).
4. `edtech-platform/frontend/public/index.html` — Student landing page (`/` redirects here in both `backend/server.js:52` and `simple-server.js:23`).
5. `edtech-platform/admin-panel/index.html` — Redirects to `admin-dashboard.html`.

### 3.3 Environment Variable Names (Values Omitted)
- **`.env.example`:** `PORT`, `NODE_ENV`, `FRONTEND_URL`, `CORS_ORIGINS`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `ALLOW_DEMO_PAYMENTS`, `GEMINI_API_KEY`.
- **`edtech-platform/backend/.env` (loaded by `backend/server.js:2`):** `PORT`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`. (Note: missing `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `FRONTEND_URL`, `CORS_ORIGINS`, `GEMINI_API_KEY`).
- **`edtech-platform/.env` (orphan unused file containing placeholder strings):** `PORT`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.

---

## 4. Technical Debt, Duplication, Dead Code & Hardcoded Data

### 4.1 Unused / Redundant Files & Dead Code
1. **`edtech-platform/utils/createQR.js`** (16 lines): Never `require()`d anywhere; duplicates `edtech-platform/backend/services/qrGenerator.js`.
2. **`edtech-platform/backend/config/database.js`** (4 lines): Unused re-export of `firebase.js`.
3. **`express-async-handler`** in both `package.json` files: Declared and installed, zero imports across the codebase.
4. **`edtech-platform/.env`**: Unused legacy `.env` with dummy values (`server.js` loads `backend/.env`).
5. **`edtech-platform/frontend/pages/certificates/certificate-download.js` & `popular-courses.js`** (5 lines each): Single-purpose bootstrap wrappers that could live cleanly inside `certificate-view.js` and `index.html`.
6. **Outdated Docs:** `edtech-platform/Project_Report.md` (describes `LocalStorage` mock phase and unimplemented controllers), `edtech-platform/DEPLOYMENT.md:18` & `Deployment_Guide.md:29-58` (still instruct manually editing hardcoded `localhost:5000` URLs even though `api.js` resolves origin dynamically), and `Git_Cleanup_Guide.md` (no `.git` directory exists in this workspace).

### 4.2 Duplicate Code & Logic
1. **Inline `<style>` Duplication:** Over 20 `.html` files duplicate `.navbar`, `.admin-layout`, `.admin-sidebar`, `.auth-container`, `.auth-card`, and `.sidebar` CSS blocks inline instead of importing shared layout stylesheets (`admin.css`, `auth.css`, `player.css`).
2. **Repeated Admin Sidebar Markup:** Identical `<aside class="admin-sidebar">...</aside>` HTML is copy-pasted across 7 admin HTML files (`admin-dashboard.html`, `add-course.html`, `manage-courses.html`, `students.html`, `payments.html`, `certificates.html`, `reviews.html`), leading to drift (e.g., `Host Live Class` only appears in `admin-dashboard.html:52`).
3. **Repeated Student Navbar Markup:** Copy-pasted `<nav class="navbar">` across 15+ student HTML files with identical external `ibb.co` logo URL.
4. **Rank Mapping Split:** `edtech-platform/utils/calculateRank.js` returns `{ rank, badge }`, while `edtech-platform/backend/services/rankCalculator.js` wraps it to return string only; badge images (`bronze-badge.png`, etc.) referenced in `utils/calculateRank.js:11-14` **do not exist anywhere in `frontend/`**.
5. **Dual Package Manifests:** `edtech-platform/package.json` and `edtech-platform/backend/package.json` duplicate identical dependency blocks, while `node_modules` only exists under `edtech-platform/backend/`.

### 4.3 Hardcoded / Seeded / Placeholder Data
1. **`edtech-platform/frontend/scripts/config.js:6-14`:** Hardcodes Firebase Web SDK config for `skilltrix-afc26` directly in client JS (public Web API key by Firebase design, but prevents switching staging/prod Firebase projects without editing source).
2. **`edtech-platform/backend/config/seedData.js:3-223`:** Hardcodes 3 starter courses (`course_1`, `course_2`, `course_3`) using public Google sample MP4 URLs (`commondatastorage.googleapis.com/gtv-videos-bucket/sample/...`) and 3 starter quizzes.
3. **`edtech-platform/backend/controllers/authController.js:3-12`:** Hardcodes 8 static promo referral codes (`NAVIN3130`, `JOEL204`, `SURYA552`, `PRAVEEN692`, `MANIKANTA849`, `SATISH730`, `SKILLTRIX100`, `WELCOME100`) instead of a DB-managed coupons/promo collection.
4. **`edtech-platform/frontend/public/index.html:64-83,131-149`:** Hero stats (`50+`, `10k+`, `100%`, `4.9/5`) and 2 student testimonials (`Aarav Kulkarni`, `Priya Sharma`) are hardcoded fallback HTML (hero stats attempt overwrite from `/api/public/stats`).
5. **External Logo URL (`https://i.ibb.co/gLZ9CqKV/47874-removebg-preview.png`):** Hardcoded across 22 HTML files instead of a local repository asset.
6. **`alert()` & `confirm()` Dialogs:** 25+ native browser `alert()`/`confirm()`/`prompt()` calls across frontend and admin JS instead of non-blocking UI modals/toasts.

### 4.4 Host Environment Note (Node/npm Shadowing)
- Verified during audit: `/Users/kotanaveen/Documents/virtual company/bin/node` and `npm` precede `/usr/local/bin` in the host `PATH` and route to `/Applications/Antigravity IDE.app/Contents/MacOS/Electron`, causing `Electron: bad option` when invoking bare `node`/`npm` outside `/usr/local/bin/`. This explains the historical note in `edtech-platform/Project_Report.md:76,106`. Invoking `/usr/local/bin/node` works cleanly (`v24.22.1`).
