# 24 — Missing Requirements & Unresolved Product Decisions (Phase 20)

## 1. Unresolved Product & Business Decisions Requiring Owner Sign-Off

1. **Supabase / PostgreSQL vs. Firebase Commitment:** The prompt referenced Supabase/PostgreSQL as previously planned technologies, whereas the codebase uses Firebase Auth + Cloud Firestore. Decide whether to launch MVP on Firebase (fastest, zero rewrite) or migrate relational entities later.
2. **Instructor Operating Model:** Will instructors be external marketplace creators earning revenue splits (requiring KYC, payouts, course submission approvals) or internal SkillTrix staff?
3. **Tax & Pricing Display:** Are listed course prices (e.g., `₹1,999`) GST-exclusive (adding 18% GST at checkout, as currently coded in `paymentService.js:42`) or GST-inclusive? Confirm GSTIN / invoice numbering rules for Indian compliance.
4. **Referral Reward Rules:** Currently referees get ₹100 off, while referrers receive no wallet credit or commission. Confirm whether referrers should earn credits/cashback, and set per-user referral caps.
5. **Certificate Eligibility Policy:** Currently passing the final quiz (`>= 40%`) unlocks certificate request even if lessons aren't marked complete (`course-player.js:79-80`). Decide if 100% lesson completion should be strictly enforced before taking the final quiz or requesting a certificate.
6. **Certificate Approval Automation:** Decide whether certificates should continue requiring manual Admin unlock (`pending_approval` -> `unlocked`) or auto-unlock immediately upon passing the quiz (or for Gold/Platinum tiers).
7. **Deployment Topology:** Choose between **Single Render Web Service** (simplest, avoids CORS/multi-host drift) vs. **Vercel Frontend + Render Backend** (requires maintaining `window.SKILLTRIX_API_URL` and CORS allowlists).
8. **AI Tutor Scope & Budget:** Decide whether to fund `GEMINI_API_KEY` usage in production with per-student daily rate limits or disable the widget until commercialization.

---

## 2. Missing Technical & Functional Requirements Identified

- **Security / Infra:** Checked-in `firestore.rules`, `firestore.indexes.json`, strict CORS rejection, `helmet`, `express-rate-limit`, `zod` validation, Razorpay webhook handler, and automated backup job.
- **Media & Storage:** Firebase Storage / CDN video & PDF upload pipeline (replacing raw sample MP4 URLs and local disk `certificates/generated/`).
- **Student Features:** Payment receipts/order history UI (`GET /api/payments/my` exists unused), assignments submission, email verification, phone OTP verification, GDPR account deletion, `404.html` / `500.html` error pages.
- **Admin / Instructor Features:** Multi-module/multi-lesson builder, multi-question quiz builder UI, support inquiry inbox (`contacts`), category & DB-backed coupon management, refund execution, audit logs.
- **QA:** Live Firebase Emulator tests, Playwright cross-viewport/dark-mode tests, and live Chrome visual verification.
