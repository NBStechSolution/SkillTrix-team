# 16 — Deployment and DevOps Audit (Phase 15)

## 1. Current Repository & Deployment Configuration Audit

1. **Git Status:** No `.git` directory exists in the workspace root (`git status` exited with `128`), although `.gitignore` (135 lines) and `Git_Cleanup_Guide.md` (48 lines) exist. Before pushing to GitHub, initialize Git cleanly and verify `edtech-platform/backend/.env`, `edtech-platform/.env`, and `serviceAccountKey.json` are excluded (`git status` check).
2. **Existing Deployment Docs (`edtech-platform/DEPLOYMENT.md` & `edtech-platform/Deployment_Guide.md`):**
   - **Outdated instructions:** Both guides still state to manually replace `"http://localhost:5000"` in `live-class.html`, `messages.html`, and `presence.js` (`Deployment_Guide.md:29-58`). In the current code, `frontend/scripts/api.js:6-18` automatically resolves `window.location.origin` (or `window.SKILLTRIX_API_URL`)!
   - **Conflict between guides:** `DEPLOYMENT.md:13` recommends Vercel (`Root Directory: frontend`) + Render backend, whereas `Deployment_Guide.md:70` recommends Render Static Site (`Root Directory: edtech-platform`) + Render Web Service (`Root Directory: edtech-platform/backend`).
3. **Missing DevOps Infrastructure:**
   - No `Dockerfile` or `docker-compose.yml`
   - No GitHub Actions / CI/CD pipeline (syntax check, `node --test`, Playwright, security audit)
   - No `render.yaml` or `vercel.json` infrastructure-as-code config
   - No error monitoring (Sentry), uptime probes, structured JSON logging, or automated Firestore backup schedules.

---

## 2. Hosting Platform Evaluation

| Platform | Best Fit For SkillTrix | Strengths | Limitations |
| :--- | :--- | :--- | :--- |
| **Render** | Backend (`Node + Socket.io`) or unified full-stack Web Service | Supports persistent WebSockets (`Socket.io`), zero-config Node deploys, custom domains, SSL | Free tier sleeps after 15m inactivity (bad for live Socket.io/API cold starts) & wipes ephemeral PDFs on restart |
| **Vercel** | Static/Frontend CDN (or future Next.js) | Fast global CDN, preview deployments, automatic SSL | Cannot host persistent `Socket.io` server; admin panel in sibling `admin-panel/` requires copying or root config |
| **Netlify** | Static Frontend | Similar to Vercel for static HTML/JS/CSS | Same sibling-folder / no-Socket.io constraint |
| **Firebase (Auth/Firestore/Storage)** | Already integrated | Serverless Auth, Firestore realtime, Storage bucket for videos/PDFs | Per-read pricing requires pagination & counters |
| **Cloudflare (DNS/CDN/R2/Stream)** | Edge SSL/WAF, R2 PDF/asset storage, Cloudflare Stream for video | Zero egress on R2; built-in DDoS/rate-limiting at edge | Extra dashboard setup |
| **AWS (EC2/ECS/S3/CloudFront)** | Large-scale (`100k–1M` users) | Maximum control, multi-AZ RDS/Redis, CloudFront signed URLs | Highest DevOps complexity; overkill for MVP |

---

## 3. Recommended Production Architecture (Beginner-Friendly & Cost-Effective)

- **MVP / Early Startup Recommended Setup:**
  1. **Single Render Web Service (Starter paid tier, always-on)** hosting `edtech-platform/backend/server.js` (serves API + Socket.io + `/frontend` + `/admin-panel` from the same origin, eliminating cross-origin cookie/CORS headaches and avoiding free-tier spin-down!). *Alternatively*, Vercel for static frontend + Render Starter for backend with `window.SKILLTRIX_API_URL` configured.
  2. **Cloudflare Free DNS + Proxy/WAF** in front of custom domain for SSL, DDoS protection, and edge caching of static assets.
  3. **Firebase Blaze Plan** (Auth + Cloud Firestore + Cloud Storage for generated certificate PDFs & uploaded notes/thumbnails).
  4. **Razorpay Live Account** (`2%` transaction fee standard; no monthly platform fee).
  5. **GitHub Actions CI** running `node --check`, `node --test`, and Playwright checks on every PR.

---

## 4. Estimated Monthly Infrastructure Costs in INR (Unverified Estimates)

> **Pricing Disclaimer:** Live cloud provider pricing could not be fetched during this offline-sandbox audit. All figures below are **unverified industry ballpark estimates** (`~₹84–₹86 / USD` assumed) and must be verified on vendor pricing pages before budgeting.

| Stage | Target Scale | Suggested Stack | Est. Monthly Cost (INR) |
| :--- | :--- | :--- | :--- |
| **Development** | Local dev + 1 dev | Local Node + Firebase Spark (Free) + Razorpay Test + GitHub Free | **₹0** |
| **MVP Launch** | Up to 1,000 users (~50 concurrent) | Render Starter (always-on Node) + Firebase Spark/Blaze (<free quotas) + Cloudflare Free | **~₹600 – ₹1,500 / mo** |
| **Early Startup** | 1,000–10,000 users (~300 concurrent) | Render Standard (2GB) + Firebase Blaze (Firestore reads + Storage) + Video CDN (Bunny/Cloudflare Stream starter) + Sentry Free | **~₹3,500 – ₹9,000 / mo** |
| **Growing Business** | 10,000–100,000 users (~3k concurrent) | Multi-instance Render/ECS + Managed Redis (Socket.io adapter) + Firebase Blaze + Dedicated Video Streaming + Transactional Email (Resend/SES) + Monitoring | **~₹20,000 – ₹65,000 / mo** |
| **Large-Scale Prod** | 100,000–1,000,000 users (~30k+ concurrent) | Auto-scaling AWS ECS/EKS or GCP Cloud Run + Managed PostgreSQL/Firestore + Redis Cluster + Multi-CDN Video + WAF + Observability | **~₹1,50,000 – ₹6,00,000+ / mo** (excluding payment gateway % fees) |
