# Deployment Guide for SkillTrix Platform

This document outlines exactly how to deploy the SkillTrix Platform into a production environment based on the specified requirements.

## Frontend Deployment (Vercel)

The frontend is currently a pure HTML/CSS/JS application residing in the `frontend` folder (along with `admin-panel`). It does not require a build step right now.

1. **GitHub Flow**: Commit the entire `edtech-platform` repository to GitHub.
2. **Vercel Setup**:
   - Go to [Vercel](https://vercel.com/) and click **Add New Project**.
   - Import your GitHub repository.
   - **Important Folder Configuration**: Under "Framework Preset", keep it as "Other". Under "Root Directory", select the `frontend/` folder.
   - Click **Deploy**. Vercel will host your static files automatically and provide a global CDN URL (e.g., `https://skilltrix.vercel.app`).
   - *Note*: If you need the Admin panel deployed as well, you may need a build step that copies `admin-panel` into the Vercel output, or host it under a sub-path proxy.

3. **Environment Setup (Frontend)**: 
   - Ensure you update `frontend/scripts` to use your production backend URL (e.g., `https://skilltrix-api.onrender.com/api/courses`) instead of `localhost`.

---

## Backend Deployment (Render)

The backend is a Node.js/Express app.

1. **Render Setup**:
   - Go to [Render](https://render.com/) and create a new **Web Service**.
   - Connect your GitHub repository.
   - **Configuration**:
     - Name: `skilltrix-api`
     - Environment: `Node`
     - Root Directory: `backend`   *(Crucial, otherwise it looks in the root)*
     - Build Command: `npm install`
     - Start Command: `npm start` (or `node server.js`)
   
2. **Environment Variables Configs**:
   In your Render Web Service settings, go to the "Environment" tab and add the following keys. These match what the provided code requires:

   ```
   # Server Port matches Express config
   PORT=5000  

   # Razorpay Config
   RAZORPAY_KEY_ID="rzp_live_yourkeyid"
   RAZORPAY_KEY_SECRET="your_razorpay_secret"

   # Firebase Admin Config (Generate from Firebase Console -> Project Settings -> Service Accounts)
   FIREBASE_PROJECT_ID="skilltrix-prod"
   FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxxxx@skilltrix-prod.iam.gserviceaccount.com"
   # IMPORTANT: The private key string MUST be copied exactly, it contains natural newline \n characters.
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvwIBAD...rest_of_key...\n-----END PRIVATE KEY-----\n"
   ```

3. **Deploy**:
   - Render will execute `npm install` and start your Express server automatically. Watch the logs to ensure "Firebase Admin initialized" and "SkillTrix API is running" appears.

---

## Database Configuration (Firebase)

Since Firebase is NoSQL and serverless, "deploying" the database just requires setting up the project in the console.

1. Go to [Firebase Console](https://console.firebase.google.com/).
2. Create project "SkillTrix".
3. Enable **Authentication** (Email/Password, Google).
4. Enable **Firestore Database** (Start in production mode).
5. Enable **Storage** (for Zoom thumbnails/PDF uploads).
6. Provide your Web SDK keys to your frontend `.env` config file (to be loaded into `auth.js`) and generate the Service Account for your Node backend deployment as mentioned above.
