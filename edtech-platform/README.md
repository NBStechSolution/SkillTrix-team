# SkillTrix EdTech Platform

Full-stack Learning Management System (LMS) built with HTML/CSS/Vanilla JS (ES Modules), Node.js, Express, Socket.io, Firebase Auth & Firestore, Razorpay, PDFKit, and QRCode.

## Requirements
- Node.js 18+ (tested on Node v24.22.1)
- Firebase project credentials in `edtech-platform/backend/.env` (or `serviceAccountKey.json`)
- Optional: Razorpay keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`), or `ALLOW_DEMO_PAYMENTS=true` for offline demo checkout
- Optional: `GEMINI_API_KEY` for live AI Study Tutor replies

## Setup & Run Locally
1. Install backend dependencies:
   ```bash
   cd edtech-platform/backend
   npm install
   ```
2. Configure environment variables in `edtech-platform/backend/.env` (see root `.env.example` for variable names).
3. Start the API, WebSocket, and static web server:
   ```bash
   npm start
   ```
4. Open `http://localhost:5000/` in your browser (Admin Panel: `http://localhost:5000/admin-panel/admin-dashboard.html`).

## Run Automated Tests
```bash
cd edtech-platform/backend
npm test
```
