# 23 — Recommended Target Folder Structure (Phase 18 / 20)

```text
skilltrix-main/
├── .env.example
├── .gitignore
├── .github/
│   └── workflows/
│       └── ci.yml                            # node --check, node --test, Playwright, audit
├── firebase.json
├── firestore.rules                           # Version-controlled Firestore security rules
├── firestore.indexes.json                    # Composite indexes (live_chat, quizResults, etc.)
├── docs/
│   └── skilltrix-audit/                      # Audit & architecture documentation
└── edtech-platform/
    ├── package.json                          # Single unified workspace manifest
    ├── Dockerfile
    ├── backend/
    │   ├── server.js                         # Canonical Express + Socket.io entrypoint
    │   ├── config/
    │   │   ├── firebase.js
    │   │   ├── env.js                        # Startup env validation (zod)
    │   │   └── seedData.js
    │   ├── middleware/
    │   │   ├── authMiddleware.js
    │   │   ├── roleMiddleware.js             # Unified RBAC (student, instructor, admin, superadmin)
    │   │   ├── validateMiddleware.js         # Zod request body/query validator
    │   │   └── rateLimitMiddleware.js
    │   ├── routes/                           # auth, courses, quizzes, assignments, payments, coupons, certs, students, instructor, reviews, admin, messages, public
    │   ├── controllers/
    │   ├── services/                         # paymentService, certificateGenerator, qrGenerator, rankCalculator, storageService, emailService, socketHandler
    │   ├── models/                           # Unified Firestore repositories (migrated from database/)
    │   └── tests/
    │       ├── unit/
    │       ├── integration/
    │       └── emulator/
    ├── frontend/
    │   ├── assets/                           # Local SVG logos, rank badges, placeholders
    │   ├── styles/                           # tokens.css, main.css, components.css, dashboard.css, darkmode.css, admin.css
    │   ├── components/                       # navbar, footer, toast, modal, course-card, quiz-card, review-card
    │   ├── scripts/                          # config.js, api.js, auth.js, darkmode.js, presence.js
    │   ├── pages/                            # Page controllers (home, courses, quiz, certificates, assignments, orders)
    │   └── public/                           # Student & public HTML views + 404.html / 500.html
    ├── instructor-panel/                     # Dedicated role-scoped instructor portal
    ├── admin-panel/                          # Admin operations portal + admin-js/
    └── tests/e2e/                            # Playwright end-to-end & mobile viewport tests
```
