import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { auth } from "./config.js";
import { flashToast } from "../components/toast.js";

const LOCAL_STATIC_PORTS = new Set(["3000", "5500", "5501", "8080", "4173", "5173"]);

export function getApiBaseUrl() {
    if (window.SKILLTRIX_API_URL) {
        return String(window.SKILLTRIX_API_URL).replace(/\/+$/, "");
    }
    const stored = localStorage.getItem("skilltrix_api_url");
    if (stored) {
        return stored.replace(/\/+$/, "");
    }
    if (window.location.protocol === "file:" || LOCAL_STATIC_PORTS.has(window.location.port)) {
        return "http://localhost:5000";
    }
    return window.location.origin;
}

export function getSocketUrl() {
    return getApiBaseUrl();
}

export function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

let authReadyPromise = null;

export function waitForAuthUser() {
    if (!auth) return Promise.resolve(null);
    if (auth.currentUser) return Promise.resolve(auth.currentUser);
    if (!authReadyPromise) {
        authReadyPromise = new Promise((resolve) => {
            let settled = false;
            const finish = (user) => {
                if (settled) return;
                settled = true;
                authReadyPromise = null;
                resolve(user || null);
            };
            const unsub = onAuthStateChanged(auth, (user) => {
                unsub();
                finish(user);
            });
            setTimeout(() => {
                unsub();
                finish(auth.currentUser);
            }, 3000);
        });
    }
    return authReadyPromise;
}

export async function getIdToken(forceRefresh = false) {
    const user = await waitForAuthUser();
    if (user) {
        const token = await user.getIdToken(forceRefresh);
        syncCachedUserToken(token);
        return token;
    }
    const cached = getCachedUser();
    return cached?.token || null;
}

export function getCachedUser() {
    try {
        const raw = localStorage.getItem("skilltrix_user");
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
}

export function setCachedUser(userObj) {
    localStorage.setItem("skilltrix_user", JSON.stringify(userObj));
}

function syncCachedUserToken(token) {
    const cached = getCachedUser();
    if (cached) {
        cached.token = token;
        setCachedUser(cached);
    }
}

export async function apiRequest(endpoint, options = {}) {
    const base = getApiBaseUrl();
    const url = endpoint.startsWith("http") ? endpoint : `${base}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    if (options.auth !== false) {
        const token = options.token || (await getIdToken());
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }
    }

    const response = await fetch(url, { ...options, headers });
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json") ? await response.json() : await response.text();

    if (!response.ok) {
        const errCode = payload?.code || null;
        const canRetryFreshToken =
            options.auth !== false &&
            !options._retriedAuth &&
            auth?.currentUser &&
            (response.status === 401 || (response.status === 403 && errCode === "auth/id-token-expired"));

        if (canRetryFreshToken) {
            try {
                const freshToken = await auth.currentUser.getIdToken(true);
                syncCachedUserToken(freshToken);
                return apiRequest(endpoint, { ...options, token: freshToken, _retriedAuth: true });
            } catch (_) {
                // Fall through and surface normalized API error without infinite retry
            }
        }

        const message = (payload && (payload.message || payload.error)) || `Request failed (${response.status})`;
        const err = new Error(message);
        err.status = response.status;
        err.code = errCode;
        err.endpoint = endpoint;
        err.payload = payload;
        throw err;
    }

    return payload;
}

export async function logoutUser(redirectTo = "/frontend/public/index.html") {
    try {
        if (auth) await signOut(auth);
    } catch (err) {
        console.warn("Signout error:", err);
    }
    localStorage.removeItem("skilltrix_user");
    window.location.href = redirectTo;
}

export async function requireAuth({ requireAdmin = false, loginUrl = "login.html" } = {}) {
    const fbUser = await waitForAuthUser();
    if (!fbUser) {
        const redirectTarget = encodeURIComponent(window.location.href);
        window.location.href = `${loginUrl}?redirect=${redirectTarget}`;
        return null;
    }

    try {
        const res = await apiRequest("/api/auth/profile");
        const profile = res.data;
        const merged = {
            uid: profile.uid || fbUser.uid,
            email: profile.email || fbUser.email,
            role: profile.role || "student",
            name: profile.displayName || fbUser.displayName || "Student",
            studentId: profile.studentId,
            phone: profile.phone,
            myReferralCode: profile.myReferralCode,
            enrolledCourses: profile.enrolledCourses || [],
            certificates: profile.certificates || [],
            rank: profile.rank || "Pending",
            averageScore: profile.averageScore || 0,
            token: await fbUser.getIdToken(),
        };
        setCachedUser(merged);

        if (requireAdmin && merged.role !== "admin" && merged.role !== "superadmin") {
            flashToast("Administrator access required.", "error");
            window.location.href = "/frontend/public/dashboard.html";
            return null;
        }

        return merged;
    } catch (error) {
        console.error("Auth check failed:", error);
        if (error.status === 401 || error.status === 403) {
            localStorage.removeItem("skilltrix_user");
            window.location.href = loginUrl;
        } else {
            flashToast("Unable to verify session with server right now. Please retry.", "error");
        }
        return null;
    }
}

export function bindLogoutButtons(redirectUrl = "/frontend/public/index.html") {
    document.querySelectorAll('[data-action="logout"], a.login-btn').forEach((el) => {
        if (el.dataset.action === "logout" || el.textContent.trim().toLowerCase() === "log out") {
            el.addEventListener("click", (e) => {
                e.preventDefault();
                logoutUser(redirectUrl);
            });
        }
    });
}
