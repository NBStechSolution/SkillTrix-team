# 08 — Phase 2 Recommendations (Code Cleanup & Architecture Consolidation)

Following the dependency-ordered roadmap in `docs/skilltrix-audit/20_DEVELOPMENT_ROADMAP.md`, **Phase 2** should focus on eliminating structural duplication, dead code/dependencies, and external asset fragility before database/auth expansion in Phases 3–4.

---

## 1. Immediate Operational Pre-Requisites Before Coding Phase 2

1. **Consolidate `.env` Files:** Move/verify `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NODE_ENV`, `CORS_ORIGINS`, and `FRONTEND_URL` inside `edtech-platform/backend/.env` (the file actually loaded by `backend/server.js`), and retire/remove the stale unloaded `edtech-platform/.env`.
2. **Initialize Git & Verify Secret Exclusion:** Run `git init` at repository root and check `git status` before staging to confirm `.env`, `edtech-platform/backend/.env`, `uploads/*`, and `certificates/generated/*.pdf` remain ignored by `.gitignore`.
3. **Install Dev QA Tooling:** Install Playwright Chromium and `firebase-tools` so Phase 1's `firestore.rules`, `firestore.indexes.json`, and responsive HTML/canvas fixes gain automated visual and emulator verification immediately.

---

## 2. Priority Code Cleanup Tasks for Phase 2 (~12 Hours Estimated)

1. **Unify Frontend Component Styles & Layouts (`TSK-13`):**
   - Extract duplicated inline `<style>` rules from `auth` pages (`login`, `signup`, `forgot-password`, `complete-profile`), utility pages (`quiz`, `quiz-result`, `verify-certificate`, `leaderboard`), and `admin-panel/*.html` into clean shared stylesheets (`frontend/styles/auth.css`, `frontend/styles/components.css`, expanding `admin-panel/admin-styles.css`).
   - Add `<script type="module">` importing `navbar.js` + shared mobile drawer across student sub-pages (`courses.html`, `leaderboard.html`, `verify-certificate.html`) so navigation consistency matches `index.html`.
2. **Replace External Logo Hotlinks (`i.ibb.co`):**
   - Save the verified SkillTrix SVG/PNG brand mark locally under `edtech-platform/frontend/assets/logo.png` (or inline SVG) so dark mode, offline local runs, and external CDN outages never break header branding.
3. **Shared Toast & Confirmation Modal (`TSK-18` partial):**
   - Extract the inline banners added in Phase 1 (`profile.html`, `checkout.html`, `admin-dashboard.html`) into reusable `frontend/components/toast.js` and `frontend/components/modal.js` modules to remove remaining `alert()` / `confirm()` calls (e.g., `reviews.html`).
4. **Dead Code & Dependency Cleanup (`TSK-19`):**
   - Audit and remove unused `express-async-handler` from `edtech-platform/package.json` & `backend/package.json` (plus sync both manifests or document `backend/package.json` as canonical) and unused `utils/` helpers (e.g., `createQR.js` once verified unused).
   - Silence `[MODULE_TYPELESS_PACKAGE_JSON]` warning cleanly when importing frontend ES modules in backend Node test scripts (e.g., `"type": "commonjs"` in `edtech-platform/backend/package.json` vs explicit `"type": "module"` in `frontend/` subfolder).
5. **Phase 2 -> Phase 3/11 Handoff Preparation:**
   - Once Phase 2 cleanup lands cleanly, execute `TSK-02` (Firebase Emulator + deploy `firestore.rules` / `firestore.indexes.json`), `TSK-09` (multi-module/multi-question authoring UI), and `TSK-03` (Razorpay webhook & test-mode E2E).
