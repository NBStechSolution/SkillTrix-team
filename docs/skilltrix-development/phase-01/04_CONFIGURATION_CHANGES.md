# 04 — Phase 1 Configuration Changes & Environment Audit

> Zero credential values or private keys are printed, copied, or committed anywhere in this document.

---

## 1. Environment File Loading & Variable Audit

- **Canonical File Loaded by Server:** `edtech-platform/backend/server.js:2` loads **`edtech-platform/backend/.env`** via `require('dotenv').config({ path: path.join(__dirname, '.env') })`.
- **Legacy / Unloaded File Detected:** `edtech-platform/.env` also exists on disk at the workspace subfolder level and contains `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`, which are **NOT loaded** by `backend/server.js`.
- **Git Tracking Status:** Verified via `git status` -> `fatal: not a git repository (or any of the parent directories): .git`. No Git history exists yet; neither `.env` file is committed anywhere.

### Key Presence Comparison (Variable Names Only)
| Variable Name | Required? | In `edtech-platform/backend/.env` | In `edtech-platform/.env` (Unloaded) | In `.env.example` | Purpose & Dev vs Prod Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `PORT` | Optional (default `5000`) | Present | Present | Present | HTTP & Socket.io server port |
| `NODE_ENV` | **Required in Prod** | Missing | Missing | Present | Defaults to `development`; `"production"` enforces strict `CORS_ORIGINS`, blocks demo payments, and hides `>=500` details |
| `CORS_ORIGINS` | **Required in Prod** | Missing | Missing | Present | Comma-separated exact allowed origins (wildcard `*` rejected when `credentials: true`); defaults to localhost/127.0.0.1 ports `5000`/`3000` in non-prod |
| `FRONTEND_URL` | Recommended | Missing | Missing | Present | Public app origin included in CORS allowlist and QR certificate verification URLs |
| `FIREBASE_PROJECT_ID` | **Required** | Present | Present | Present | Firebase project identifier for Admin SDK |
| `FIREBASE_CLIENT_EMAIL` | **Required** | Present | Present | Present | Service account email for Admin SDK |
| `FIREBASE_PRIVATE_KEY` | **Required** | Present | Present | Present | Service account PEM private key (escaped `\n`) |
| `FIREBASE_STORAGE_BUCKET` | Optional | Missing | Missing | Present | Future Firebase Storage bucket |
| `RAZORPAY_KEY_ID` | Required for live/test checkout | Missing | Present (unloaded!) | Present | Razorpay key (`rzp_test_...` -> `razorpay_test`; `rzp_live_...` -> `razorpay_live`) |
| `RAZORPAY_KEY_SECRET` | Required for Razorpay HMAC | Missing | Present (unloaded!) | Present | Razorpay API secret used for order creation & webhook/checkout HMAC |
| `ALLOW_DEMO_PAYMENTS` | Dev/Test only | Missing | Missing | Present | Only active outside `production` when Razorpay keys are absent (`false` by default) |
| `GEMINI_API_KEY` | Optional | Missing | Missing | Present | Enables AI Tutor response generation |

---

## 2. Repository Hygiene Changes

### `.gitignore`
- Preserves existing `.env`, `.env.test`, `.env.production`, `.env.local`, `node_modules/`, `.firebase/`, `serviceAccountKey.json`, `firebase-*.json`, `*.log`.
- Added runtime artifact exclusions:
  - `edtech-platform/certificates/generated/*.pdf`
  - `edtech-platform/uploads/*` with `!edtech-platform/uploads/.gitkeep`

### `.env.example`
- Updated root `.env.example` to clearly annotate `# Backend loads variables from: edtech-platform/backend/.env`, `NODE_ENV=development`, `FRONTEND_URL`, `CORS_ORIGINS`, `ALLOW_DEMO_PAYMENTS=false`, Firebase Admin placeholders, Razorpay placeholders, and optional `GEMINI_API_KEY=`.

---

## 3. Firebase Configuration Foundation (`edtech-platform/`)

- **`firebase.json`:** Links `firestore.rules` and `firestore.indexes.json` and defines local Emulator ports (`auth: 9099`, `firestore: 8080`, UI `4000`, `singleProjectMode: true`).
- **`firestore.rules`:**
  - `announcements/{announcementId}`, `live_chat/{messageId}`: signed-in read (`request.auth != null`), backend-only write (`false`).
  - `leaderboard/{userId}`, `reviews/{reviewId}`: public read (`true`), backend-only write (`false`).
  - `courses/{courseId}`: public read when `resource.data.status == 'Published'`, or admin custom claim (`role == 'admin' || role == 'superadmin' || admin == true`), backend-only write (`false`).
  - Private / financial collections (`students`, `users`, `student_progress`, `student_notes`, `quizzes`, `quizResults`, `paymentOrders`, `payments`, `certificates`, `directMessages`, `contacts`, `newsletter`, `settings`, `counters`) & fallback `/{document=**}`: `allow read, write: if false;` (Admin SDK bypasses Security Rules by design, so all private CRUD flows safely through Express routes).
- **Important Difference (Backend Admin SDK vs Direct Browser Firestore):** Backend `firebase-admin` ignores client rules cleanly and authorizes users via `verifyToken` / `verifyAdmin` + Firestore student profile checks; browser Firestore SDK listeners (`announcements`, `live_chat`, `leaderboard`) are governed strictly by `firestore.rules`. Notice admin roles currently live in Firestore `students/{uid}.role` (checked by Express) rather than synced Firebase Custom Auth Claims (`request.auth.token.role`), so admin direct Firestore draft reads would require custom claim syncing during Phase 4 if ever queried client-side.
- **`firestore.indexes.json`:** Adds composite indexes for `live_chat` (`roomId ASC, timestamp ASC`) and `quizResults` (`uid ASC, courseId ASC, submittedAt DESC`).
- **Verification Blocker:** `firebase` CLI is not installed locally, so neither `firebase emulators:start` nor rule unit tests were executed.
