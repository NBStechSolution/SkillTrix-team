# 19 — Final Recommended Architecture (Phase 18)

## 1. Recommended Target Technology Stack
- **Frontend:** Retain Vanilla HTML5/CSS3/ES Modules (zero-build) for MVP, adding shared Web Components/partial loaders for Navbar & Admin Sidebar, `toast.js`/`modal.js`, and modular CSS (`tokens.css`, `components.css`, `auth.css`, `player.css`, `admin.css`). (Optional post-PMF migration to Next.js/Vite if SEO SSR pages grow.)
- **Backend API & Real-Time:** Retain **Node.js + Express.js + Socket.io**, hardened with `helmet`, `express-rate-limit`, `zod` validation, `pino` logging, Razorpay webhook raw-body handler, and `@socket.io/redis-adapter` (when scaling beyond 1 instance).
- **Database & Auth:** Retain **Firebase Auth** (with Custom Claims RBAC) + **Cloud Firestore** (with deployed `firestore.rules`, `firestore.indexes.json`, pagination, and atomic summary counters). *(Consider adding PostgreSQL/Supabase ONLY if complex relational instructor payouts, double-entry ledgers, and multi-tenant B2B billing outgrow Firestore.)*
- **Storage & Video Delivery:** **Firebase Storage** (or Cloudflare R2) for generated certificate PDFs, profile avatars, and study PDFs; **Cloudflare Stream / Mux / Bunny Stream** (HLS adaptive video with signed URLs) for commercial course videos.
- **Payments, Email & Monitoring:** **Razorpay** (Orders + Webhooks + Refunds), **Resend / Amazon SES** (transactional emails), **Sentry** (backend & frontend error tracking), **GitHub Actions** (CI/CD).

---

## 2. Target Architecture Diagrams (7 Mermaid Diagrams)

### 2.1 Complete System Architecture
```mermaid
flowchart LR
    U[Student / Admin / Instructor Browser] -->|HTTPS| CF[Cloudflare DNS / WAF / Edge Cache]
    CF -->|Static & API / WebSocket| API[Express + Socket.io Cluster]
    U -->|Firebase Auth SDK| FA[Firebase Auth]
    API -->|Admin SDK Verify| FA
    API -->|CRUD / Transactions| FS[(Cloud Firestore)]
    API -->|State / PubSub| RD[(Redis Cache & Socket Adapter)]
    API -->|Orders / Webhooks| RP[Razorpay Gateway]
    API -->|PDF Upload / Assets| ST[(Firebase Storage / R2)]
    API -->|Streaming Tokens| VS[HLS Video CDN]
    API -->|AI Study Tutor| GM[Gemini API]
    API -->|Transactional Emails| EM[Email Provider SES/Resend]
```

### 2.2 Database Architecture (Target Core + Commercial Entities)
```mermaid
erDiagram
    USERS ||--o{ ENROLLMENTS : holds
    USERS ||--o{ QUIZ_RESULTS : earns
    USERS ||--o{ PAYMENTS : pays
    USERS ||--o{ CERTIFICATES : receives
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ SUBMISSIONS : uploads
    COURSES ||--o{ MODULES : contains
    MODULES ||--o{ LESSONS : contains
    COURSES ||--|| QUIZZES : assessed_by
    COURSES ||--o{ ASSIGNMENTS : requires
    COURSES ||--o{ ENROLLMENTS : tracks
    COUPONS ||--o{ PAYMENTS : discounts
    USERS ||--o{ PAYOUTS : settles_to
```

### 2.3 Frontend and Backend Communication
```mermaid
sequenceDiagram
    participant UI as Browser ES Module (api.js)
    participant Auth as Firebase Auth Client
    participant API as Express REST API
    participant WS as Socket.io Server
    UI->>Auth: Sign In / getIdToken()
    Auth-->>UI: Fresh JWT ID Token
    UI->>API: fetch(/api/*, Authorization: Bearer JWT)
    API-->>UI: JSON { data / error }
    UI->>WS: io.connect(auth: { token: JWT })
    WS-->>UI: presence_update / poll_sync / private_message
```

### 2.4 Authentication & RBAC Flow
```mermaid
flowchart TD
    A[User Sign In / Sign Up] --> B[Firebase Client Auth]
    B --> C[POST /api/auth/register with ID Token]
    C --> D[Backend verifyIdToken -> uid/email]
    D --> E[Create/Sync students/uid + Atomic STU-XXXXX]
    E --> F[Check Firebase Custom Claims + students.role]
    F --> G{Role?}
    G -->|student| H[Student Dashboard]
    G -->|instructor| I[Instructor Portal - Course Scoped]
    G -->|admin / superadmin| J[Admin Panel]
```

### 2.5 Course Learning Flow
```mermaid
flowchart LR
    A[Enrolled Course] --> B[Fetch Course + Progress + Notes]
    B --> C[Stream HLS Video + Wait loadedmetadata]
    C --> D[Seek Saved Timestamp]
    D --> E[Mark Lesson Complete -> PUT /progress]
    E --> F[Download Module PDF + Save Cloud Notes]
    F --> G[Pass Final Quiz -> Request Certificate]
```

### 2.6 Payment & Webhook Flow
```mermaid
sequenceDiagram
    participant Student
    participant UI as checkout.html
    participant API as Express Backend
    participant RP as Razorpay
    participant DB as Firestore
    Student->>UI: Click Pay Securely (+ optional coupon/referral)
    UI->>API: POST /api/payments/create-order
    API->>DB: Read authoritative course price & validate coupon
    API->>RP: orders.create(serverTotal * 100)
    RP-->>API: order_id
    API-->>UI: order + keyId
    UI->>RP: Razorpay Checkout Modal
    RP-->>UI: payment_id + signature
    UI->>API: POST /api/payments/verify
    RP-->>API: Async Webhook payment.captured (idempotent fallback)
    API->>DB: Transaction: mark paid + enroll student + increment count + create invoice
```

### 2.7 Deployment Infrastructure
```mermaid
flowchart TB
    GH[GitHub Repo + GitHub Actions CI] -->|Pass Tests & Checks| CD[Deploy Pipeline]
    CD -->|API + Socket.io| R[Render Web Service / ECS]
    CD -->|Static Assets| V[Vercel / Cloudflare Pages]
    R --> FB[(Firebase Auth, Firestore & Storage)]
    R --> RD[(Managed Redis)]
    V -->|API / WS| CF[Cloudflare Custom Domain + WAF]
    CF --> R
```

---

## 3. Reusable Existing Components & Non-Destructive Migration Strategy
- **Keep & Reuse Directly:** `backend/services/{paymentService.js, certificateGenerator.js, qrGenerator.js, rankCalculator.js}`, `backend/middleware/{authMiddleware.js, adminMiddleware.js}`, `backend/controllers/*`, `database/*`, `frontend/scripts/{config.js, api.js, auth.js, presence.js}`, `frontend/components/*`, `frontend/styles/main.css`.
- **Migration Strategy (Zero Data Loss):**
  1. Keep existing `students`, `courses`, `quizzes`, `quizResults`, `payments`, `certificates`, `reviews`, `leaderboard` schemas intact; add additive optional fields (`instructorId`, `storagePath`, `invoiceNumber`).
  2. Sync existing `students/{uid}.role` documents to Firebase Custom Claims via a one-time idempotent migration script (`scripts/syncCustomClaims.js`).
  3. Backfill `certificates/{id}.pdfUrl` by lazily uploading regenerated PDFs to Firebase Storage on first download (`certificateController.js:167`).
  4. Replace hardcoded `PROMO_REFERRAL_CODES` by seeding them into a new `coupons` collection while keeping legacy `myReferralCode` lookups compatible.
