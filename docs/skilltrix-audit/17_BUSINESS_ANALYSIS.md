# 17 — Business and Product Analysis (Phase 16)

> **Separation Notice:** Section 1 describes what exists in the codebase today. Sections 2–4 present commercial product and strategy recommendations (not currently implemented).

---

## 1. Existing Product Foundation in Code
- **Current Value Proposition:** Affordable INR-priced tech/design courses (`₹1,499`–`₹2,499`), peer-referral discounts (`₹100` off), live whiteboard + polling sessions, server-graded rank tiers (`Bronze`–`Platinum`), global leaderboard, AI Study Tutor endpoint, and employer-verifiable QR PDF certificates.
- **Strengths:** End-to-end credential integrity (quiz threshold + admin approval + QR verification), built-in viral referral loop (`myReferralCode`), low-latency interactive classroom tools, zero-cost static frontend footprint.
- **Weaknesses:** Missing instructor self-service portal, no free lead-magnet courses/1st-lesson previews before login, no GST invoices/refund automation, no video hosting/anti-piracy protection (raw public MP4 URLs), no engagement retention loops (streaks, automated emails, WhatsApp notifications).

---

## 2. Target Audience & Market Positioning
1. **Primary Segment (B2C):** College engineering/design students and early-career upskillers in India looking for job-ready MERN, AI/Data Science, and UI/UX cohorts priced under ₹3,000 with verifiable portfolio credentials.
2. **Secondary Segment (B2B / Campus):** Training & Placement cells, coding clubs, and bootcamps seeking cohort tracking + verifiable certificates.
3. **Competitive Differentiation:** Combine Udemy-level affordability with **authentic, employer-verifiable skill tiers** (`Silver`/`Gold`/`Platinum` earned via server-graded assessments rather than "click next to complete" certificates) plus live whiteboard doubt-clearing.

---

## 3. Recommended Monetization & Revenue Models
- **Phase 1 (Immediate):**
  - **Freemium Hook:** Offer 1 free introductory module or mini-course (`₹0` 1-click enroll) to capture verified leads and feed paid upsells.
  - **Tiered Course + Cohort Bundles:** Self-paced recorded tier (`₹1,499`) vs. Live Mentorship + Verified Capstone Certificate tier (`₹3,999`).
  - **Dual-Sided Referral Rewards:** Credit ₹100 wallet/discount to *both* the referee (already coded) and the referrer upon paid checkout.
- **Phase 2 (Growth):**
  - **SkillTrix Pro Subscription (Monthly/Annual Pass):** Unlimited access to recorded library + monthly live workshops.
  - **Instructor Marketplace Split:** e.g., 70/30 creator share on organic sales, 50/50 on SkillTrix-driven ad traffic (requires Instructor Portal & Payout ledger).
  - **B2B Campus Licenses:** Bulk seat keys + placement readiness reports for universities.

---

## 4. Retention & Acquisition Strategy (Product Roadmap Alignment)
- **Acquisition:** SEO-optimized public course landing pages (SSR/static pages per course rather than JS-only `#home-courses-grid`), LinkedIn certificate shares linking directly to `verify-certificate.html` (already supported—add referral/course CTA on the verification page so hiring managers & peers discover SkillTrix!).
- **Retention:** Daily study streaks, automated transactional emails ("Certificate Unlocked!", "New Live Class in 1 Hour", "Incomplete Quiz Reminder"), cohort leaderboards scoped to active month, and downloadable GST invoices for employer reimbursement.
