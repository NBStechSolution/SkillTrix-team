import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

export const firebaseConfig = {
    apiKey: "AIzaSyBhYH0N6UugoUSZ0gEMcAKMch2NArZnQCI",
    authDomain: "skilltrix-afc26.firebaseapp.com",
    projectId: "skilltrix-afc26",
    storageBucket: "skilltrix-afc26.firebasestorage.app",
    messagingSenderId: "896452754860",
    appId: "1:896452754860:web:961d49f8323ed89f20ce09",
    measurementId: "G-LF3LXFBRQC"
};

let app = null;
let auth = null;
let db = null;

try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
} catch (error) {
    console.error("Firebase Initialization Error:", error);
}

export { app, auth, db };
