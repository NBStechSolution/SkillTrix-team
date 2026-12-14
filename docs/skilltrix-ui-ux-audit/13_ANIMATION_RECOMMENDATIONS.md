# SkillTrix — Phase 13: Purposeful Motion & Micro-Interaction Specifications

**Existing Motion Baseline Inspected:** [main.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/main.css), [components.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/components.css), [pages.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/pages.css), [toast.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/toast.js), [skeletons.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/components/skeletons.js)  
**Critique of Current State:** Existing transitions use generic `0.2s`/`0.24s` `ease` lifts, an exaggerated `.ai-btn:hover { transform: scale(1.1); }` (`pages.css:578`), and skeleton shimmers exist solely for `renderCourseSkeletons()`. Several pages jump abruptly on route/tab switches, and `@media (prefers-reduced-motion: reduce)` isn't enforced uniformly across hover transforms and keyframes.

---

## 1. Motion Token Philosophy

- **Principle:** *Restrained Physics & Feedback Clarity* — Motion guides orientation (drawer open, tab change, progress milestone, notification reveal), never distracts video watching or reading. Avoid infinite decorative glows, 3D flips, or parallax scroll hijacking.
- **GPU Composite-Only Properties:** Restrict animations strictly to `transform` and `opacity` (plus `width`/`stroke-dashoffset` only on compact determinate meters!).
- **Motion Timing Scale:**
  - `--dur-fast`: `140ms` (`micro presses, focus border, button active`)
  - `--dur-base`: `220ms` (`cards, dropdowns, accordion expand, tabs`)
  - `--dur-slow`: `320ms` (`mobile drawer slide, modal entrance, progress ring fill`)
  - `--ease-standard`: `cubic-bezier(0.22, 1, 0.36, 1)` (crisp deceleration)
  - `--ease-exit`: `cubic-bezier(0.4, 0, 1, 1)`

---

## 2. Proposed `16`-Point Animation & Micro-Interaction Specification

| # | UI Surface | Purpose | Trigger | Duration & Easing | Implementation Approach | Perf Constraint | Reduced-Motion Alternative |
|---|---|---|---|---|---|---|---|
| 1 | **Route & Content Reveal** | Prevent abrupt blank-to-text jump after hydration | Initial `DOMContentLoaded` content ready | `200ms` `--ease-standard` | `opacity: 0 -> 1`, `translateY(4px -> 0)` on main grid container | Animate once per load; no scroll-retrigger | Instant opacity `1`, `0px` translate |
| 2 | **Sticky Navbar Elevation** | Establish depth separation on scroll | `window.scrollY > 12` (`IntersectionObserver` sentinel) | `180ms` `ease-out` | Toggle `.is-scrolled` swapping subtle bottom border + soft elevation shadow | Sentinel element (`0px` scroll listener overhead) | Instant border swap |
| 3 | **Hero Primary Showcase Switch** | Preview interactive platform modules without video bloat | Click / keyboard selection of capability tab | `220ms` `--ease-standard` | Crossfade `opacity` + `translateX(8px -> 0)` across panel swap | `will-change: opacity, transform` during swap only | Instant panel swap |
| 4 | **Course Card Hover** | Signal clickable preview/card affordance subtly | Pointer hover / keyboard `:focus-visible` | `200ms` `--ease-standard` | Subtle border tint + `translateY(-2px)` + inner artwork `scale(1.02)` (no heavy blur spread) | Keep `overflow: hidden` on `.course-thumb` | Border highlight only (`0px` lift) |
| 5 | **Primary & Secondary Buttons** | Tactile click confirmation & anti-double-click clarity | `:hover`, `:active`, `.is-loading` | `140ms` `ease-out` | `:active { transform: translateY(1px) scale(0.99); }` + inline 14px CSS border spinner | Compositor transform + crisp SVG spin | Spinner dot pulse / color shift only |
| 6 | **Inline Form Field Errors** | Draw eye immediately to invalid fields (`login`, `checkout`, `add-course`) | Form validation failure | `180ms` `--ease-standard` | Crisp `4px` horizontal micro-nudge (`2` cycles max) + fade-in error message under label | Short CSS keyframe on form message | Instant red border & error banner |
| 7 | **Dashboard Progress Bars** | Reinforce forward momentum visually | Dashboard / Course load & lesson completion toggle | `420ms` `--ease-standard` | Scale `scaleX(0 -> P)` or `width` inside pill rail with tabular `%` text | `transform: scaleX(...)` on fill inner bar | Direct final width immediately |
| 8 | **Mobile Drawer (`Student` & `Admin`)** | Preserve spatial context when opening side nav | Hamburger tap / backdrop click / `Escape` | `260ms` open / `200ms` close `--ease-standard` | `translateX(100% -> 0)` drawer + `opacity: 0 -> 1` backdrop scrim | Compositor-only transform | Instant show/hide (`display`) |
| 9 | **Admin Accordion Steps (`add-course`)** | Reduce vertical overwhelm (`4,860px` -> structured workflow) | Expand/collapse lesson or question card | `220ms` `--ease-standard` | CSS Grid `grid-template-rows: 0fr -> 1fr` (smooth reflow without hardcoded `max-height`) | Contained inside `.builder-item-card` | Instant collapse/expand |
| 10 | **Confirm & Course Preview Modals** | Focus visual attention cleanly inside dialog | `showConfirmModal` / Modal open (`modal.js`) | `220ms` open `--ease-standard` | Backdrop opacity `0->1`; `.stx-modal-card` `scale(0.96 -> 1) + translateY(8px -> 0)` | Compositor transform + opacity | Instant modal appearance |
| 11 | **Notification & Dropdown Popovers** | Smooth menu appearance (`notification-bell`, mobile sort) | Click / Enter on trigger | `160ms` `--ease-standard` | `transform-origin: top right`; `opacity: 0->1`, `scale(0.97->1)` | No layout thrash (`position: absolute`) | Instant show/hide |
| 12 | **Toast Stack (`toast.js`)** | Non-disruptive feedback entrance & exit | `showToast()` call / auto-timeout | `220ms` enter / `160ms` exit | `translateY(-8px -> 0)` + `opacity` fade out cleanly on dismiss | Detached fixed overlay region | Direct fade only |
| 13 | **Universal Table & Card Skeletons** | Replace jarring text `"Loading..."` across all tables & dashboards | API pending state (`renderTableSkeleton`, `renderCardSkeleton`) | `1400ms` linear shimmer | Subtle gradient sweep across masked surface blocks matching target layout height (prevents CLS!) | CSS `@keyframes` masked pseudo-element | Static muted placeholder tint (no sweep) |
| 14 | **Lesson Completion Toggle (`course-player`)** | Reward milestone completion cleanly | Checkmark click or `90%` video completion | `240ms` `--ease-standard` | SVG checkmark `stroke-dashoffset` draw + badge green pill tint | Single small `20px` SVG path | Instant solid emerald check badge |
| 15 | **Quiz Answer Selection & Score Ring** | Reinforce selection & passing achievement | Option tap / Quiz result load | `150ms` tap / `650ms` SVG score ring | Radio border fill morph + SVG `circle` `stroke-dashoffset` draw to final `%` | Smooth `stroke-dashoffset` with `tnum` countup | Final static SVG ring immediately |
| 16 | **Certificate Unlock Celebration** | Give earned credentials memorable ceremony | Status `"unlocked"` load on `certificate.html` | `400ms` `--ease-standard` | Subtle geometric seal fade/scale (`0.92 -> 1`) + gentle border reveal (no overwhelming full-screen confetti loop!) | Single 1-shot reveal on first view | Immediate crisp unlocked presentation |

> **Global Failsafe CSS Rule Required in `tokens.css`:**
> ```css
> @media (prefers-reduced-motion: reduce) {
>   *, *::before, *::after {
>     animation-duration: 0.01ms !important;
>     animation-iteration-count: 1 !important;
>     transition-duration: 0.01ms !important;
>     scroll-behavior: auto !important;
>   }
> }
> ```
