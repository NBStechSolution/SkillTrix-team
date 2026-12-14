# 07 — Remaining Issues & External Blockers

---

## 1. Phase 1 Items Blocked on External Tooling or Credentials

| ID | Priority | Blocked Item | Exact Blocker | Resolution Required |
| :--- | :---: | :--- | :--- | :--- |
| **`BLK-01`** | **P0** | Firebase Security Rules & Indexes Emulator Verification | `firebase` CLI is not installed locally (`firebase: command not found`) | Install `firebase-tools` (`npm i -g firebase-tools`), run `firebase emulators:start` in `edtech-platform/`, test anonymous/student/admin Firestore access, and deploy rules + indexes |
| **`BLK-02`** | **P0** | Razorpay Live / Test Credentials & Split `.env` Sync | `edtech-platform/backend/.env` lacks `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (only present in unloaded `edtech-platform/.env`); webhook route not in Phase 1 scope | Consolidate Razorpay test credentials into `edtech-platform/backend/.env`, remove stale root/subfolder `.env` duplicate, and complete Razorpay test checkout + implement `/api/payments/webhook` in Phase 11 |
| **`BLK-03`** | **P1** | Multi-Viewport Visual Browser & Canvas QA | Neither `playwright` nor `google-chrome` / DevTools active debug port is installed on host | Install Playwright Chromium (`npx playwright install chromium`) and run automated visual checks (`320×568` through `1920×1080`), HTML5 video playback, Pointer whiteboard draw/resize, and dark-mode contrast checks |

---

## 2. Carryover Issues Deferred by Scope to Phases 2–19

| Tracker / Audit ID | Priority | Summary | Target Phase |
| :--- | :---: | :--- | :---: |
| **`TSK-09` / `ISS-009`** | **P1** | `add-course.html` currently supports only 1 starter lesson and `quiz.html` lacks multi-question quiz authoring UI (backend already supports full arrays) | Phase 9 / 10 |
| **`TSK-10` / `ISS-010`** | **P1** | Generated certificate PDFs write to ephemeral local disk (`edtech-platform/certificates/generated/`) instead of Firebase Storage / R2 | Phase 10 |
| **`ISS-013`** | **P2** | Initialize Git repository (`git init`) with clean `.gitignore` so `.env` / secrets remain protected on push | Phase 16 (before CI/CD) |
| **`TSK-12` / `ISS-014`** | **P2** | Missing `helmet`, `express-rate-limit`, structured `zod`/`joi` request validation, and `/api/courses` + `/api/public/stats` response caching | Phase 15 |
| **`TSK-13`** | **P2** | Extract remaining repeated inline `<style>` blocks, hardcoded external `i.ibb.co` logo URL, and legacy dead files (`utils/createQR.js`, `express-async-handler`) | Phase 2 |
| **`TSK-14`** | **P2** | Build student `my-orders.html` page wired to existing `GET /api/payments/my` and downloadable GST receipts | Phase 6 |
| **`TSK-16` / `TSK-17`** | **P2** | Separate `instructor` role + custom auth claims sync + `/instructor-panel/`, plus assignments & grading workflow | Phase 4 / 7 / 10 |
| **`TSK-18`** | **P3** | Add dedicated `404.html` / `500.html` pages and standardize remaining `alert()`/`confirm()` calls (`student-manager`, `reviews`, etc.) onto shared `toast.js` / `modal.js` | Phase 5 |
| **`NODE-ESM-WARN`** | **P3** | Running ES modules (`player-helpers.js`, `auth-errors.js`) directly inside Node `--test` emits `[MODULE_TYPELESS_PACKAGE_JSON]` warning because `edtech-platform/package.json` omits `"type"` | Phase 2 (rename/config `.mjs` cleanly or add `"type": "commonjs"` in `backend/package.json`) |
