# SkillTrix EdTech Platform - Deployment Guide

Congratulations! You have successfully upgraded SkillTrix from a simulated front-end prototype to a production-ready application powered by a **Node.js** backend and real-time **WebSockets (Socket.io)**.

Because WebSockets require an active Node server to route messages between different computers, you can no longer simply double-click the `index.html` file to get the full experience. You must deploy it.

Follow this guide to get your application running live on the internet so anyone can use it.

---

## Architecture Overview
Your application is currently split into two logical parts that need to be served:
1. **The Backend API & WebSocket Server:** Runs on Node.js/Express (`edtech-platform/backend/server.js`)
2. **The Frontend (Student & Admin):** Static HTML/CSS/JS files (`edtech-platform/frontend` and `edtech-platform/admin-panel`)

The easiest way to deploy this full-stack app for free is using **Render.com**. Render allows you to host the Node backend as a "Web Service" and the Static Frontend as a "Static Site".

---

## Step 1: Prepare Your Code for Production (GitHub)

Before deploying, your code needs to be in a repository.
1. Create a free account on [GitHub](https://github.com/).
2. Create a new, empty repository named `skilltrix`.
3. Push your entire `edtech-platform` folder up to this GitHub repository.

> **Important Frontend Configuration Update Requirement:**
> Before pushing, you must update the `Socket.io` connection URLs in your frontend files.
> Currently, they point to localhost: `const socket = io("http://localhost:5000", ...);`
> *   In `live-class.html`, `messages.html`, and `presence.js`: You will need to change `"http://localhost:5000"` to the actual URL Render gives you for your backend (e.g., `"https://skilltrix-backend.onrender.com"`). **Keep them as localhost for local testing, but remember to change them when deploying.**

---

## Step 2: Deploy the Backend to Render

1. Create a free account on [Render.com](https://render.com/).
2. Click **New +** and select **Web Service**.
3. Connect your GitHub account and select your `skilltrix` repository.
4. Fill out the configuration:
    *   **Name:** `skilltrix-backend`
    *   **Root Directory:** `edtech-platform/backend`
    *   **Environment:** `Node`
    *   **Build Command:** `npm install`
    *   **Start Command:** `node server.js`
5. Click **Create Web Service**. 
6. Wait 2-3 minutes for it to build and deploy. Once live, Render will give you a URL like `https://skilltrix-backend.onrender.com`. 
7. **Copy this URL**.

---

## Step 3: Update Frontend Socket URLs

Now that your backend is live, tell your frontend where to find it.
1. In your local code, go to:
    *   `edtech-platform/frontend/public/live-class.html` (Line ~143)
    *   `edtech-platform/frontend/public/messages.html` (Line ~218)
    *   `edtech-platform/frontend/scripts/presence.js` (Line ~5)
2. Change `const socket = io("http://localhost:5000" ...)` to `const socket = io("YOUR_NEW_RENDER_URL", ...)`
3. Commit and push these changes to GitHub.

---

## Step 4: Deploy the Frontend to Render

1. Go back to your Render.com dashboard.
2. Click **New +** and select **Static Site**.
3. Select your `skilltrix` repository again.
4. Fill out the configuration:
    *   **Name:** `skilltrix-frontend`
    *   **Root Directory:** `edtech-platform` (Leave this blank or root so it serves both frontend and admin folders)
    *   **Build Command:** (Leave blank)
    *   **Publish Directory:** `.` (or wherever your `index.html` lives relative to root)
5. Click **Create Static Site**.

---

## 🎉 You're Done!

Render will give you a final URL for your frontend (e.g., `https://skilltrix-frontend.onrender.com`). Send this link to your friends, teachers, and students! 

Because of the Socket.io backend you deployed, they can now chat with each other, see who is online globally, and interact on the whiteboard in true real-time from anywhere in the world.
