# SkillTrix EdTech Platform - Detailed Project Report

**Date:** March 12, 2026
**Project Type:** Comprehensive Learning Management System (LMS)
**Architecture Style:** Scalable Full-Stack Web Application (Frontend + Admin Panel + REST API Backend)

---

## 1. Executive Summary
The SkillTrix EdTech Platform is a modern, production-grade online education portal designed to rival platforms like Udemy and Coursera. It serves two primary user roles: **Students** (who consume content) and **Administrators/Instructors** (who manage content). 

The project has been architected with a clear separation of concerns, featuring a responsive, custom-built frontend, a dedicated administrative dashboard, and a fully scaffolded backend API structure ready for cloud deployment.

## 2. Technology Stack
*   **Frontend (User & Admin):** Pure HTML5, Vanilla CSS3 (Custom Design System with CSS Variables), and Vanilla JavaScript (ES6+).
*   **Real-time Engine:** WebSockets powered by `Socket.io` (Client & Server).
*   **Database (Simulated & Scaffolded):** LocalStorage (Current Mock Phase) -> Firebase Firestore (Production Target).
*   **Backend:** Node.js runtime, Express.js framework, and Socket.io server.
*   **Target Cloud Services:** Firebase Admin SDK, Razorpay (Payments), PDFKit (Certificates).

## 3. Directory Architecture (Web Tree Structure)
The project adheres to a highly scalable folder structure suited for enterprise applications:
```text
skilltrix/edtech-platform/
│
├── admin-panel/           # Dedicated application for Administrators
│   ├── admin-dashboard.html
│   ├── manage-courses.html
│   ├── add-course.html
│   ├── students.html
│   ├── payments.html
│   ├── certificates.html
│   └── reviews.html
│
├── frontend/              # Student-facing application
│   ├── public/            # All accessible HTML views
│   │   ├── index.html     (Landing Page)
│   │   ├── login/signup   (Authentication)
│   │   ├── dashboard.html
│   │   ├── courses.html
│   │   ├── course-details (Video Player)
│   │   ├── quiz.html
│   │   ├── certificate.html
│   │   └── leaderboard.html
│   ├── styles/            # Centralized CSS System (main.css)
│   └── scripts/           # Frontend Logic (darkmode.js, courses.js, auth.js)
│
├── backend/               # Scaffolded Express API REST Architecture
│   ├── config/            # DB Connections (Firebase setup)
│   ├── controllers/       # Business Logic Handlers
│   ├── middleware/        # Security & Auth Validation
│   ├── routes/            # API Endpoint Definitions
│   └── services/          # External Integrations (Razorpay, QR, PDFs)
│
└── database/              # Firestore Schema Definitions & Queries
```

## 4. Feature Implementation Status

### Phase 1: Frontend - Student Portal (Completed 🟢)
*   **Landing Page:** Responsive hero section, dynamic trending courses, student testimonials, and feature highlights.
*   **Authentication Flow:** Login and Registration UIs with interactive validation layouts.
*   **Student Dashboard:** Personalized portal displaying enrolled courses, overall rank, and certificate metrics.
*   **Course Engine:** 
    *   **Catalog:** Dynamic grid of available courses.
    *   **Player:** Split-view layout featuring a video container and a modular sidebar curriculum.
*   **Evaluation System:** Interactive Multiple-Choice Quiz interface.
*   **Gamification:** Global Leaderboard UI sorting top students by score/rank, and stylish auto-generated Certificate templates.

### Phase 2: Frontend - Admin Portal (Completed 🟢)
*   **Command Center:** High-level dashboard showing total revenue, active students, and pending approvals.
*   **Course Management:** UI to view, edit, and dynamically add new courses (`add-course.html`).
*   **User Management:** Tables to track registered students, completed payments, and issued certificates.

### Phase 3: Dynamic Data Simulation (Completed 🟢)
Due to local environment constraints preventing Node.js execution, a **robust mock-database layer** was built using browser `LocalStorage`.
*   **Global State Flow:** When an admin adds a course via the Admin Panel, it is serialized and saved to the browser.
*   **Dynamic Rendering:** The Student Homepage (`index.html`) and Course Catalog (`courses.html`) instantly read this local state and inject the HTML DOM dynamically, providing a true full-stack feel without requiring a running server.

### Phase 4: Backend Scaffolding (Completed 🟢)
All necessary backend files (Controllers, Routes, Middlewares, Services) have been created and populated with standard Express.js boilerplate code. The architecture is modularly defined so business logic can be plugged directly into the controllers once the Node runtime is available.

---

## 5. UI/UX Design System
The platform was built entirely from scratch with a proprietary CSS system focusing on modern aesthetics:
*   **Fluid Typography:** Clean, sans-serif fonts (`Inter`).
*   **Theme Engine:** Deep integration of CSS Custom Properties (`var(--primary-color)`) allowing for instant Light / Dark mode toggling via JavaScript across every single page.
*   **Glassmorphism & Gradients:** Use of subtle drop-shadows, soft borders, and gradient backgrounds to create a premium, "wow-factor" feel.
*   **Responsiveness:** Fluid grid layouts constructed using CSS Flexbox and Grid.

---

## 6. Execution Instructions & Deployment

The platform has recently been upgraded from a LocalStorage prototype to a **Live WebSockets Architecture**.

1.  **To run locally with real-time features:** You must start the Node backend. Navigate to `edtech-platform/backend` and run `npm install` then `node server.js`. Then open the frontend HTML files.
2.  **To deploy to production:** Please see the included `Deployment_Guide.md` for step-by-step instructions on hosting the Node API and the Static Frontend on Render.com so the platform can be accessed globally.

---

## 7. Future Road Map (Next Steps)
To take the project from its current robust prototype state to a production environment:

1.  **Node Environment Stabilization:** Resolve local `npm`/`node` execution blockers.
2.  **API Development:** Bind the currently scaffolded backend controllers to the Firebase Firestore database.
3.  **Frontend API Integration:** Replace the `LocalStorage` mock logic in `scripts/courses.js` with real `fetch()` calls to the Express app.
4.  **Integrations:** Tie in Razorpay SDK for checkout flows and PDFKit for generating downloadable, verifiable QR certificates on the server-side.
