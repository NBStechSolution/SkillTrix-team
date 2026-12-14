# SkillTrix — Phase 3: Landing Page (`index.html`) Deep Audit

**Inspected Files:** [index.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/index.html) (`317` lines), [hero-section.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/home/hero-section.js), [popular-courses.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/home/popular-courses.js), [features-section.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/pages/home/features-section.js), [main.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/main.css)  
**Screenshots Examined:** [live-index-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-1440x900-light.png), [live-index-1440x900-dark.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-1440x900-dark.png), [live-index-320x568-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-320x568-light.png), [live-index-375x812-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-375x812-light.png), [live-index-768x1024-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-index-768x1024-light.png)

---

## 1. Section-by-Section Deep Inspection (`index.html`)

| Section | Lines | Visual & Code Evidence | UX / Credibility Assessment | Action |
|---|---:|---|---|---|
| **Navbar (`navbar.js`)** | `1–105` | Sticky top bar (`Home`, `Courses`, `Leaderboard`, `Features`, `Contact`, Theme Toggle, `Log In`, `Get Started`). Fails `axe` dark-mode contrast on links; wraps `"Log In"` onto 2 lines at `320px`; hamburger touch height `36px`. | Good primary routes; lacks search bar / role indicator and mobile button hits `<44px` comfort. | **Redesign** tokens, `320px` fit & dark contrast |
| **Hero Left Copy & Stats** | `40–77` | Clear H1 + value prop + `"Explore Courses"` + `"Watch Demo"` CTAs. `#hero-stat-courses` (`50+`) and `#hero-stat-students` (`10k+`) flash statically before `hero-section.js` replaces them with `11+` & `3+`. At `320px`, badge, headline, and CTA clip slightly on right. | **Misleading / jarring stat shift** harms first-impression trust when numbers visibly shrink by `99%`! | **Retain** copy structure; **Redesign** zero-flash skeleton/honest static copy; fix `320px` |
| **Hero Right Showcase Card** | `80–106` | Static preview card (`Full-Stack React & Node Bootcamp · Module 2 · 78% Complete` + links to `Live Room`, `Leaderboard`, `Verify ID`). Pill `#hero-showcase-top > .stx-pill-success` fails `axe` color-contrast (`19` light nodes across page!). Note: that React/Node course does **not** exist in the 11 live Firestore courses! | Shows platform features well visually, but displays an imaginary course absent from live catalog and clips at `320px`. | **Replace** static promo card with live featured track or verified interactive product preview |
| **Featured Courses (`#home-courses-grid`)** | `109–121` | `popular-courses.js:4` dumps **all `11` live courses** onto the homepage (`5,823px` page height, `7,465px` on `320px`!). Cards 1–3 broken `bg-grad-*` white headers; Card 4 `"Python Fundamentals"` dumps 865-char Admin HTML; `"Preview"` bounces guests to Login (`P0`). | Single highest visual-trust failure on the landing page. Overwhelms visitors before they even see features or certificate proof. | **Fix DB data + card template**; curate top **3–6 courses** cleanly with category tabs + `"View All 11 Courses"` CTA |
| **Features Grid (`#features`)** | `124–160` | 4 feature cards. Header `.section-header.center` places `Platform Capabilities` badge, `h2`, and `p` **horizontally side-by-side** instead of centered above cards (`main.css:501`). | Unintentional horizontal crowding pushes heading off-axis; good core feature points once aligned. | **Fix** `.section-header.center` to vertical stack; **Add** interactive capability tabs |
| **Testimonials (`#testimonials`)** | `162–188` | Two static hardcoded HTML student quotes (`Aarav Kulkarni` and `Priya Sharma`) without photos, dates, LinkedIn/verified course links, or DB backing. | **Flagged as unverified placeholder testimonials** (only 3 real learners on leaderboard in live DB and 0/low reviews). | **Remove** fabricated names/quotes until real moderated reviews (`>=3` live verified reviews) populate dynamically from `/api/reviews` |
| **Contact & Newsletter (`#contact`)** | `191–245` | Side-by-side `"Send a Message"` contact form + Newsletter box wired to `POST /api/contact` and `POST /api/newsletter` (`toast` feedback). Header uses `.section-header.center` horizontal bug too! | Functional backend wiring! Visually oversized spacing above form; needs accessible labels/inline validation states. | **Retain** functional backend wiring; align header + tighten split layout |
| **Demo Video Modal (`#demo-video-modal`)** | `258–263` | `"Watch Demo"` button opens `<video src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4">`. | Playing a cartoon rabbit movie when a prospective EdTech student clicks `"Watch Demo"` severely undermines brand professionalism. | **Replace** with recorded SkillTrix platform walkthrough MP4/WebM or interactive product tour screenshots |
| **Footer (`footer.js`)** | `1–35` | Dark slate/clean footer with platform links (`Browse Courses`, `Leaderboard`, `Verify Certificate`) — touch height `17px`. | Missing Help/FAQ, Terms/Privacy links, Contact email, and social/trust badges; mobile tap height `17px`. | **Expand** link groups & `44px` tap padding |

---

## 2. Missing Landing Page Sections vs Commercial EdTech Standards

Compared against Coursera, Udemy, Scaler, and upGrad:
- **Missing Search Entry on Homepage:** Visitors cannot search courses directly from the hero (`courses.html` only).
- **Missing Interactive Category Explorer:** Quick entry tiles (`Web Development`, `Python & AI`, `Design`, `Computer Basics`) linking to pre-filtered `courses.html?category=...`.
- **Missing How It Works (4-Step Learning Loop):** Enroll -> Structured Video & Cloud Notes -> Project Assignments & Quiz -> QR-Verified PDF Certificate.
- **Missing Certificate Sample + Instant Verify Preview:** Visitors only see a tiny pill (`Verify ID`), not a visual preview of the verifiable QR credential they earn.
- **Missing FAQ Accordion:** Common questions (free starter access, certification process, mobile access, refund/hold status transparency) aren't answered anywhere before signup.

---

## 3. Recommended Premium Landing Page Architecture (Section Ordering)

1. **Top Navbar:** Logo Lockup + Quick Course Search Trigger + Primary Nav (`Courses`, `Leaderboard`, `Verify Certificate`) + Theme Toggle + `Log In` / `Get Started` (clean `44px` tap targets).
2. **Focused Above-the-Fold Hero (`~640px` height):** Verified outcome H1 + 1-sentence value prop + Category quick-links + `[Browse Free & Paid Courses]` + `[See Sample Certificate / Tour]` paired on desktop with an authentic live interactive preview panel (pulled dynamically from highest-rated/free course without hardcoded React fiction or `10k+` metric inflation).
3. **Category & Career Track Strip:** 4–6 clean domain pills linking directly into `courses.html?category=...`.
4. **Curated Flagship Courses (Max `3`–`6` Cards):** Free course (`Python Fundamentals` once cleaned!) + top unique courses with clean SVG/thumbnail headers, 2-line description clamp, real rating (`New` pill instead of fake `4.9 (0)` when `reviewsCnt === 0`), and guest-accessible **Curriculum Preview** CTA (`P0` fix required).
5. **How SkillTrix Works + Live Platform Capabilities:** Visual 3-column learning system (Structured Modules & Resume + Quizzes & Assignments + Real-Time Whiteboard & Direct Mentor Chat).
6. **Verified Credential Spotlight:** Real interactive mock/sample QR certificate graphic explaining employer instant verification (`verify-certificate.html`).
7. **Frequently Asked Questions (`FAQ`):** Concise expandable `<details>` / ARIA accordion clarifying enrollment, certificates, live classes, and online checkout status.
8. **Support Inquiry & Cohort Updates Footer CTA:** Compact dual-panel Contact/Newsletter block + full structured multi-column Footer (`Platform`, `Credentials`, `Support`, `Legal`).
