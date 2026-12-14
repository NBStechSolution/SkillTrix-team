# SkillTrix — Phase 5: Authentication & Onboarding Flow Deep Audit

**Inspected Files:** [login.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/login.html), [signup.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/signup.html), [forgot-password.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/forgot-password.html), [complete-profile.html](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/public/complete-profile.html), [auth.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/scripts/auth.js), [auth-errors.js](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/scripts/auth-errors.js), [auth.css](file:///Users/kotanaveen/Downloads/skilltrix-main/edtech-platform/frontend/styles/auth.css)  
**Screenshots Examined:** [live-login-1440x900-light.png](file:///Users/kotanaveen/Downloads/skilltrix-main/docs/skilltrix-ui-ux-audit/screenshots/live-login-1440x900-light.png), `live-login-1440x900-dark.png`, `live-login-375x812-light.png`, `live-signup-1440x900-light.png`, `live-signup-375x812-light.png`, `live-forgot-password-1440x900-light.png`, `mock-complete-profile-1440x900-light.png`

---

## 1. Per-Page Usability & Visual Matrix

| Page | Light `axe` | Dark `axe` | Desktop Fit (`1440`) | Mobile (`375`) Findings | Key Functional & UX Gaps |
|---|---:|---:|---|---|---|
| `login.html` | `0` | `1` (`color-contrast` on `.forgot-pass`, 2 nodes) | `.auth-split-shell` (Promo Left + Form Right) | Small touch targets: password eye `26x26`, checkbox `13x13`, `Forgot Password?` height `22px`, `Sign up free` `17px`. | Split layout + top header repeats SkillTrix brand logo **three times** on one screen; no inline real-time email validation before submit; dark link contrast fails AA. |
| `signup.html` | `0` | `1` (`color-contrast` on contact link, 2 nodes) | `.auth-split-shell` (`994px` height, fits well) | Same `26x26` eye button & `13x13` consent checkbox. Also `Meta` SEO + missing `<main>` landmark (`1` issue). | No live password strength meter or explicit requirements helper (`min 6 chars`); Phone Auth OTP signup option is missing despite Firebase Phone Auth being enabled in Console. |
| `forgot-password.html` | `0` | `1` (`color-contrast` on `.auth-inline-link`, 1 node) | **Incompatible `.auth-card-centered` shell** with top nav bar (`Back to Login` pill) | `Back to Login` `h:36px`; brand link unnamed (`""`) on mobile. | Completely broken layout parity vs `login`/`signup` split cards; returns generic success without clarifying spam folder / resend cooldown timer. |
| `complete-profile.html` | `0` | `0` | `.auth-split-shell` | Checkbox touch size `13x13`. | **`required` WhatsApp updates checkbox (`complete-profile.html:46`)** blocks legitimate Google OAuth users from completing their account unless they consent to marketing updates! No skip/phone-optional path cleanly separated. |

---

## 2. Detailed Flow & Accessibility Audit Findings

1. **Auth Error Feedback & Loading States (`auth.js` + `auth-errors.js`):**
   - **Strengths:** Clean Firebase error code translation in `auth-errors.js` (`auth/invalid-credential`, `auth/popup-closed-by-user`, `auth/requires-recent-login`, etc.), live `#auth-error-msg` inline error banner (`role="alert"` check recommended), and loading states (`"Signing in..."`) preventing double clicks.
   - **Gaps:** `#remember` checkbox defaults visually small (`13x13`); Google OAuth redirect vs popup recovery lacks a clear spinner overlay when waiting on backend `/api/auth/login` profile hydration; no `emailVerified` prompt banner for unverified email registrations.
2. **Redirect Preservation Bug Interaction:**
   - When `course-card.js` or `course-player.js:11` bounces an unauthenticated guest to `login.html?redirect=...`, the user is forced into an account wall **before** they can even read the syllabus or preview free lessons (`UIX-001`, `P0`).
3. **Lighthouse Accessibility & SEO Metrics Measured on `login.html`:**
   - Performance **`100`**, Accessibility **`94`**, Best Practices **`96`**, SEO **`91`**. Deducted for `landmark-one-main` (wrapper `<section>` instead of `<main>`), missing `<meta name="description">`, and favicon `404`.
4. **Firebase Console Feature Alignment:**
   - Console reports Email/Password, Google, AND **Phone Authentication** enabled, yet zero UI exists on `login.html` or `signup.html` for Phone Number + OTP sign-in (only phone number collection text input on `signup.html` & `complete-profile.html`).

---

## 3. Recommended Unified Authentication & Onboarding Design

1. **Unified Visual Shell Across All 4 Auth Pages:** Migrate `forgot-password.html` onto `.auth-split-shell` (using a single brand lockup in the left panel on desktop and crisp single compact header on mobile — removing the 3x logo repetition).
2. **Accessible Form Controls (`44x44` Standard):** Enlarge password visibility toggle (`btn-icon` `40x40`/`44x44`), increase checkbox wrapper hit-area via `<label>` `min-height: 44px`, add `<main>` wrapper on all auth pages, and boost dark-mode `#93C5FD` / `#818CF8` inline link contrast (`> 5:1`).
3. **Split Legal Consent vs Optional Marketing (`complete-profile.html` & `signup.html`):** Keep *Terms & Privacy* mandatory, make **WhatsApp course/promo alerts optional** (never block login onboarding on marketing opt-in!).
4. **Guided First-Time Onboarding Stepper (Post-Signup):** After signup/profile completion, land new learners on a clean 1-step welcome card inside `dashboard.html` offering: *"1. Start Free Starter Course (`Python Fundamentals`) / 2. Pick Focus Area (`Web`, `AI`, `Design`, `Basics`) / 3. Verify Email Badge"*, eliminating the cold empty dashboard shock.
5. **Phone OTP Readiness (Optional Phase 2 Add-On):** Expose an optional `"Continue with Phone OTP"` tab inside the unified auth card once `recaptcha-verifier` UX states (`send OTP`, `6-digit input`, `resend countdown`) are styled into Concept A tokens.
