# 13 — Performance and Scalability Audit (Phase 12)

> **Measurement Notice:** No load tests, latency benchmarks, or memory profiling were executed against live services. Capacity assessments below are architectural evaluations with explicit workload assumptions rather than fabricated benchmarks.

---

## 1. Current Frontend, Backend & Database Bottlenecks

### 1.1 Frontend & Asset Delivery
- **No Bundling / Minification:** 25 HTML pages import multiple unbundled ES modules (`config.js`, `api.js`, `courses.js`, etc.) + external CDN ESM (`firebase-app`, `firebase-auth`, `firebase-firestore`, `socket.io`) creating waterfall HTTP requests on initial load.
- **External Hotlinked Assets:** Logo (`ibb.co`) and sample videos (`commondatastorage.googleapis.com`) bypass local caching/CDN control.
- **Direct HTML5 `<video>` Delivery:** `course-details.html:43` streams raw MP4 files without adaptive bitrate (HLS/DASH), CDN edge caching, or signed expiry URLs.
- **5-Second Progress Polling (`course-player.js:145`):** Writes to Firestore `student_progress` every 5 seconds while video plays; tolerable for small cohorts, but increases Firestore write costs linearly with active learners.

### 1.2 Backend & Database Queries
- **Full-Collection Scans (Critical Scale Bottleneck):**
  - `courseModel.getAllCourses` (`courseModel.js:14`): reads all `courses` documents, filtering `category` and `search` in Node memory.
  - `resultModel.getTopLeaderboard` (`resultModel.js:64`): reads all `leaderboard` docs instead of Firestore `.orderBy('score','desc').limit(N)`.
  - `studentModel.getAllStudents` (`studentProfile.js:55`): reads all students into memory for both `/api/students` and `/api/students/contacts` (`studentController.js:69`).
  - `adminController.getAdminStats` (`adminController.js:8-13`): scans `students`, `courses`, `payments`, and `certificates` completely on every dashboard load.
  - `publicController.getPlatformStats` (`publicController.js:7-12`): scans `courses`, `students`, and `certificates` on every unauthenticated landing page visit!
- **Synchronous PDF Generation:** `certificateGenerator.js` generates PDFKit + QR PNG buffers inside the Express HTTP handler and saves to local ephemeral disk (`certificates/generated/`).
- **In-Memory Socket.io State:** `connectedUsers`, `userSockets`, `roomPolls`, and `roomBoards` (`socketHandler.js:23-26`) live inside a single Node process, preventing multi-worker clustering or multi-instance horizontal scaling. Also `presence_update` broadcasts the full online user array to **every** connected socket on every connect/disconnect (`O(N^2)` bandwidth growth as concurrent users rise!).

---

## 2. Scaling Architecture Matrix (100 to 1,000,000 Registered Users)

**Workload Assumptions (Explicit):**
- Concurrent active ratio: **~5%–10%** of registered users at peak; **~1%–2%** simultaneously connected to Socket.io during peak live classes.
- Average catalog size: **50–500 courses**; average quiz submissions: **2 per course per active learner**.

| Registered Users | Est. Peak Concurrent (Active / Socket) | Bottlenecks Hit First | Required Architecture Changes |
| :--- | :--- | :--- | :--- |
| **100** | ~10 active / ~5 sockets | None functionally; cold-start latency on free hosts | Single Render Node instance + Firestore + Razorpay + Vercel/static CDN. |
| **1,000** | ~100 active / ~30 sockets | Full-collection scans in `getPlatformStats` & `presence_update` chatter | Add 5-min in-memory cache for `/api/public/stats` & `/api/courses`; use Firestore `.orderBy().limit()` on leaderboard; move PDFs to Firebase Storage. |
| **10,000** | ~1,000 active / ~200 sockets | `getAdminStats` & `getAllStudents` Firestore read costs/timeouts; `getMessagingContacts` dumping 10k rows; `presence_update` broadcasting 200-item array on every join/leave | Add Firestore pagination (`startAfter`/`limit`); maintain atomic `stats/global` counter doc via transactions/Cloud Functions; replace global `presence_update` broadcast with room/contact-scoped presence; move video to HLS CDN (Cloudflare Stream / Mux). |
| **100,000** | ~8,000 active / ~1,500 sockets | Single Node process Event Loop / WebSocket ceiling; in-memory `roomBoards` & `roomPolls` prevent horizontal scaling; Firestore full-text course search impossible | Scale to 2–4 stateless API pods + sticky/Redis Socket.io cluster (`@socket.io/redis-adapter`); offload PDF/analytics jobs to BullMQ/Redis workers; add Algolia/Typesense for course search; consider migrating billing/relational ledger to PostgreSQL. |
| **1,000,000** | ~75,000 active / ~15,000 sockets | Monolith DB hotspots, Firestore write/sec per-doc limits on global counters, Socket.io fanout bottlenecks, multi-region latency | Microservices/modular separation (Auth/Catalog, Learning/Streaming, Real-time Gateway, Payments/Billing); sharded distributed counters; dedicated Redis cluster + Kafka/PubSub; Cloudflare Edge caching; PostgreSQL read replicas + object storage CDN. |
