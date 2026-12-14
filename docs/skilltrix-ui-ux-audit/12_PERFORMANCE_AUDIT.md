# SkillTrix — Phase 14B: Performance & Technical Asset Audit (Measured Lighthouse + Code Inspection)

**Measurement Date:** 2026-12-13  
**Tool & Target:** `Lighthouse v13.8.0` run locally against live running Express server (`http://127.0.0.1:5051`) serving unauthenticated production assets.  
**Important Epistemic Boundary:** Authenticated student views (`dashboard`, `course-details` HLS/MP4 playback, `live-class` Socket.io streams) and real internet production CDN latencies on Render were **not** benchmarked via Lighthouse and remain **Estimates / Code-Inspection Findings Only**. No synthetic numbers are reported below.

---

## 1. Actual Measured Lighthouse v13.8.0 Results (`http://127.0.0.1:5051`)

| Audit Run | Form Factor | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `index-mobile` | Mobile (throttled) | **99** | **95** | **96** | **91** | **1.7 s** | **1.7 s** | **0 ms** | **0.006** | **1.7 s** |
| `index-desktop` | Desktop | **87** | **95** | **96** | **91** | **1.6 s** | **1.6 s** | **0 ms** | **0.007** | **1.6 s** |
| `courses-mobile` | Mobile (throttled) | **100** | **91** | **96** | **91** | **1.5 s** | **1.5 s** | **0 ms** | **0.002** | **1.5 s** |
| `login-mobile` | Mobile (throttled) | **100** | **94** | **96** | **91** | **1.5 s** | **1.5 s** | **0 ms** | **0.001** | **1.5 s** |

*(Why is `index-desktop` Perf `87` while mobile is `99`? Lighthouse flags desktop external Font/Firebase script fetch scheduling and render-blocking `<link>`/`<script>` ordering relative to desktop CPU/network throttling baseline even with `0 ms` TBT and `1.6 s` LCP).*

---

## 2. Top Measured Lighthouse Diagnostics & Root Causes

| Opportunity / Audit Diagnostic | Measured Impact (`Lighthouse 13.8.0`) | Affected Runs | Root Cause & Verification |
|---|---|---|---|
| **`unused-javascript` (External Firebase CDN Modules)** | **~`129–130 KiB` wasted** on cold guest visits | `courses-mobile` (`130 KiB`), `index-desktop` (`129 KiB`), `login-mobile` (`129 KiB`) | `api.js` eagerly imports `firebase-app.js` + `firebase-auth.js` (`gstatic.com`) on page load even on pure public browsing pages (`index.html`, `courses.html`) when a guest has no session! |
| **`cache-insight` (Missing Static Asset Cache Headers)** | **`80 KiB` repeat-load waste** | `index-mobile`, `index-desktop`, `courses-mobile`, `login-mobile` | Express serves `frontend/` static JS/CSS/SVG without `max-age` / `immutable` or versioned query hashes. |
| **`unminified-css` & `unminified-javascript`** | Unminified raw stylesheets (`107 KB` CSS, e.g., `54 KB` `pages.css`) | `courses-mobile`, `index-desktop`, `login-mobile` | Raw author source CSS/JS is served directly without build minification or route splitting (`pages.css` `2,133` lines covers player + messages + live class + orders + quiz + certs in one global stylesheet!). |
| **`unsized-images`** | CLS risk flag (`0.006–0.007` observed currently, climbs when real course `thumbnailUrl` images load!) | `index-mobile`, `index-desktop` | `<img src="../assets/skilltrix-logo.svg">` and dynamically injected `<img>` course covers (`course-card.js`) omit explicit `width` / `height` and `aspect-ratio` lock attributes. |
| **`errors-in-console` (Best Practices `96`)** | `1` browser console error per page load | All 4 runs | Browser requests `/favicon.ico` and receives HTTP `404` because no favicon link/icon is served at root. |
| **`meta-description` (SEO `91`)** | SEO deduction on every page | All 4 runs | Public HTML `<head>` lacks `<meta name="description" content="...">` and OpenGraph/Twitter tags. |

---

## 3. Code-Level Asset & Rendering Bottlenecks Observed

1. **Duplicate CSS Payloads & Monolithic `pages.css` (`54,014` bytes / `2,133` lines):**
   - Every authenticated subpage (`checkout`, `quiz`, `profile`, `messages`, `live-class`) downloads ALL `54 KB` of `pages.css` even when using only `~10%` of it.
   - `admin-styles.css` (`14.3 KB`) re-implements card/table/pill spacing rules separately from `components.css` / `main.css`.
2. **Hero Flash (`50+`/`10k+` -> `11+`/`3+`) & Sequential API Waterfall:**
   - `courses.js:36` wisely uses `Promise.all([fetchCourses(), waitForAuthUser()])` in parallel (`good`), whereas `index.html` renders all `11` course cards synchronously inside one DOM grid without `content-visibility: auto` or image `loading="lazy"`.
3. **Eager Socket.io Client Load on Pages Not Needing Realtime (`messages.html` ok, keep out of public/catalog):**
   - Correctly scoped (`presence.js` only loads on `messages.html`), MUST remain excluded from guest pages while Firebase Auth SDK should also be lazy-imported on guest routes only when `localStorage.getItem('user_data')` exists or clicking Auth/Enrolled triggers!
4. **Heavy Un-optimized External Fonts Request:**
   - Check Google Fonts preconnect & subsetting (`Plus Jakarta Sans` + `Inter` + `JetBrains Mono`) using `&display=swap` so `FCP` remains `<=1.5s`.

---

## 4. Prioritized Performance Remediation Targets

1. **Add Favicon + Explicit `width`/`height` + `aspect-ratio` on Logo & Course Thumbnails** (Fixes Lighthouse `errors-in-console` `96 -> 100` Best Practices & eliminates image CLS before real course thumbnails launch).
2. **Add `<meta name="description">` across Public HTML Pages** (Lifts SEO `91 -> 100`).
3. **Lazy-Load Firebase SDK on Unauthenticated Public Visits (`index`, `courses`, `leaderboard`, `verify-certificate`)** until login or cached token detection (Reclaims **`~129 KiB` unused JS** on initial mobile landing!).
4. **Split `pages.css` into Modular Feature CSS + Add Express Static Cache-Control (`ETag` + `max-age`)** (Reduces unused CSS per page by `>60%` and resolves Lighthouse `80 KiB` cache flag).
5. **Minify CSS/JS Assets via Lightweight Production Build Step (`esbuild` / Vite or pure minifier script without framework rewrite)** before commercial Render deployment.
