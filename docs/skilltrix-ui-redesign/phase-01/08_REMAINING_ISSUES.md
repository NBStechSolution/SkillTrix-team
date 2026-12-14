# SkillTrix — UI/UX Redesign Phase 1: Remaining Issues & Phase 2 Readiness

Phase 1 resolved all `3` P0 blockers and the foundational P1/P2 design-system, contrast, mobile layout, and validation issues. The items below remain intentionally scoped for **UI/UX Phases 2–5** (not started in Phase 1 per plan guardrails) or depend on external manual configuration.

---

## 1. Intentionally Deferred UI/UX Roadmap Items (Phases 2+)

| Original Issue ID | Item & Current Status | Scheduled Phase / Effort |
|---|---|---|
| **UIX-009** (Partial) | Dead duplicate code removed in `course-player.js`; mobile `course-details.html` still stacks full vertical player below modules rather than a tabbed `Curriculum \| Notes \| Assignments \| Reviews` workspace. | Phase 4 — Learning Workspace (`8h`) |
| **UIX-015** | `add-course.html` accessibility (`UIX-003`), validation summary, and Draft button are fixed, while the page still renders a single vertical form instead of a **4-Step Wizard** with collapsible lesson/quiz accordions and live card preview. | Phase 5 — Admin Wizard (`14h`) |
| **UIX-017** (Partial) | Added `favicon.svg` + `<meta description>` across all pages (lifting LH Best Practices & SEO to `100`), while **lazy-loading Firebase ESM on guest routes** (~`129 KiB` cold-visit savings), splitting `pages.css`, static `Cache-Control max-age` tuning, and CSS/JS minification remain open. | Phase 6 — Performance (`6h`) |
| **UIX-022** | Fixed required WhatsApp checkbox in `complete-profile.html`, while migrating `forgot-password.html` to `.auth-split-shell` and adding Phone OTP UI remain open. | Phase 3 — Auth & Public Pages (`4h`) |
| **UIX-027** | Web Certificate preview (`certificate.html`) fixed for `320px` wrapping; adding Issue Date, Credential Verify URL copy box, and removing duplicate status copy scheduled next. | Phase 4 — Certificates (`4h`) |
| **UIX-028** (Partial) | Checkboxes, password toggles, filter chips, theme toggles, and nav menu buttons upgraded (`40–44px` hit areas); remaining small `18×18` raw checkboxes inside `.checkbox-row`, `quiz` radios inside `.option`, and `live-class` ink swatches / brush-size chips flagged `<36px` in `375×812` telemetry. | Phase 2 / Mobile Touch Polish (`2h`) |
| **UIX-029** | Fixed `404.html` card width (single row on desktop), while adding shared full navbar/breadcrumb navigation onto utility pages (`profile`, `messages`, `quiz`, `certificate`, `my-orders`) remains scheduled. | Phase 2 — Shared Chrome (`3h`) |
| **UIX-031 / UIX-033 / UIX-035 / UIX-036 / UIX-037** | Debounced notes autosave, quiz question jump palette & answer review, Admin dashboard chart/search/pagination, auth duplicate logo trim, and Profile billing prominence. | Phases 3–5 (`21.5h`) |
| **UIX-038 to UIX-042** | WebRTC Live Video/Audio & attendance, Theater/PiP player & captions, student streaks/goals heatmap, dedicated Instructor dashboard, and docked in-player AI tutor. | Future Product Phases (`70h+`) |

---

## 2. Unverified Scopes & External Manual Tasks

1. **Manual Screen-Reader & Real Mobile Device Walkthrough:** Automated `axe-core` and Chromium responsive telemetry passed `100%` (`0/32` Light, `0/32` Dark, `0/32` Overflow), while manual VoiceOver/NVDA navigation, physical Android/iOS keyboard behavior in `messages.html`/`live-class.html`, and real production Render CDN TTFB remain **Unverified**.
2. **Production Live Firestore Cleanup:** Applying [07_DATABASE_CORRECTION_PROPOSAL.md](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-redesign/phase-01/07_DATABASE_CORRECTION_PROPOSAL.md) (deduplication, categories, description fix, curriculum authoring) requires explicit owner authorization.
3. **Production Deployment, Rules Deploy & Payments:** Firestore rules deployment, Render deployment, and Razorpay live credentials remain intentionally on hold (`ALLOW_DEMO_PAYMENTS=false`).
