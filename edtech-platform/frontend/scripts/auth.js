import {
    signInWithPopup,
    GoogleAuthProvider,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    updateProfile,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { auth } from "./config.js";
import { apiRequest, getCachedUser, setCachedUser, waitForAuthUser, bindLogoutButtons } from "./api.js";
import { formatAuthError } from "./auth-errors.js";
import { showToast } from "../components/toast.js";

function getRedirectTarget(defaultPath = "dashboard.html") {
    const params = new URLSearchParams(window.location.search);
    const target = params.get("redirect");
    if (!target) return defaultPath;
    if (target.startsWith("/") && !target.startsWith("//")) {
        return target;
    }
    if (target.startsWith(window.location.origin + "/")) {
        return target;
    }
    return defaultPath;
}

function buildCompleteProfileUrl() {
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect");
    return redirect ? `complete-profile.html?redirect=${encodeURIComponent(redirect)}` : "complete-profile.html";
}

async function syncUserWithBackend(firebaseUser, extra = {}) {
    const token = await firebaseUser.getIdToken(true);
    setCachedUser({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        name: extra.displayName || firebaseUser.displayName || "Student",
        role: "student",
        token,
    });

    const response = await apiRequest("/api/auth/register", {
        method: "POST",
        token,
        body: JSON.stringify({
            displayName: extra.displayName || firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Student",
            phone: extra.phone || firebaseUser.phoneNumber || undefined,
            appliedReferral: extra.appliedReferral || undefined,
        }),
    });

    const profile = response.data || {};
    const merged = {
        uid: firebaseUser.uid,
        email: profile.email || firebaseUser.email,
        role: profile.role || "student",
        name: profile.displayName || firebaseUser.displayName || "Student",
        studentId: profile.studentId,
        phone: profile.phone || null,
        appliedReferral: profile.appliedReferral || null,
        myReferralCode: profile.myReferralCode || null,
        enrolledCourses: profile.enrolledCourses || [],
        certificates: profile.certificates || [],
        token,
    };
    setCachedUser(merged);
    return merged;
}

document.addEventListener("DOMContentLoaded", async () => {
    bindLogoutButtons();

    // Accessible show/hide password toggles across auth pages
    const toggleBtns = document.querySelectorAll("[data-password-toggle]");
    if (toggleBtns.length) {
        try {
            const { ICONS } = await import("../components/icons.js");
            toggleBtns.forEach((btn) => {
                btn.innerHTML = ICONS.eye;
                btn.addEventListener("click", () => {
                    const inputId = btn.getAttribute("data-password-toggle");
                    const input = document.getElementById(inputId);
                    if (!input) return;
                    const showing = input.type === "text";
                    input.type = showing ? "password" : "text";
                    btn.innerHTML = showing ? ICONS.eye : ICONS.eyeOff;
                    btn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
                    btn.setAttribute("aria-pressed", String(!showing));
                });
            });
        } catch (_) {}
    }

    const path = window.location.pathname;

    const googleBtn = document.querySelector(".google-btn");
    const loginForm = document.querySelector('form[action="dashboard.html"]');

    // 1. Google OAuth Login / Signup
    if (googleBtn) {
        googleBtn.addEventListener("click", async (e) => {
            e.preventDefault();
            if (googleBtn.disabled) return;
            googleBtn.disabled = true;
            try {
                const provider = new GoogleAuthProvider();
                provider.setCustomParameters({ prompt: "select_account" });

                let result;
                try {
                    result = await signInWithPopup(auth, provider);
                } catch (googleErr) {
                    const sanitizedCode = googleErr?.code || "auth/popup-error";
                    console.error(`Google authentication error [${sanitizedCode}]`);
                    showToast("Google Authentication Error: " + formatAuthError(googleErr), { type: "error" });
                    return;
                }

                const appliedRefInput = document.getElementById("refcode");
                const appliedReferral = appliedRefInput ? appliedRefInput.value.trim().toUpperCase() : null;

                let user;
                try {
                    user = await syncUserWithBackend(result.user, {
                        displayName: result.user.displayName,
                        appliedReferral,
                    });
                } catch (syncErr) {
                    const statusLabel = syncErr?.status ? `HTTP ${syncErr.status}` : (syncErr?.code || "SyncError");
                    console.error(`Backend profile sync error [${statusLabel}]`);
                    if (syncErr?.status === 401 || syncErr?.status === 403) {
                        localStorage.removeItem("skilltrix_user");
                    }
                    showToast(`Profile Sync Error (${statusLabel}): ` + formatAuthError(syncErr), { type: "error" });
                    return;
                }

                if (!user.phone) {
                    window.location.href = buildCompleteProfileUrl();
                } else if (user.role === "admin" || user.role === "superadmin") {
                    window.location.href = getRedirectTarget("../../admin-panel/admin-dashboard.html");
                } else {
                    window.location.href = getRedirectTarget("dashboard.html");
                }
            } finally {
                googleBtn.disabled = false;
            }
        });
    }

    // 2. Email & Password Login
    if (loginForm && path.includes("login.html")) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;
            const remember = document.getElementById("remember")?.checked;
            const submitBtn = loginForm.querySelector(".submit-btn");

            if (submitBtn) submitBtn.disabled = true;
            try {
                let result;
                try {
                    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
                    result = await signInWithEmailAndPassword(auth, email, password);
                } catch (authErr) {
                    showToast("Login failed: " + formatAuthError(authErr), { type: "error" });
                    return;
                }

                let user;
                try {
                    user = await syncUserWithBackend(result.user);
                } catch (syncErr) {
                    const statusLabel = syncErr?.status ? `HTTP ${syncErr.status}` : (syncErr?.code || "SyncError");
                    showToast(`Profile Sync Error (${statusLabel}): ` + formatAuthError(syncErr), { type: "error" });
                    return;
                }

                if (user.role === "admin" || user.role === "superadmin") {
                    window.location.href = getRedirectTarget("../../admin-panel/admin-dashboard.html");
                } else {
                    window.location.href = getRedirectTarget("dashboard.html");
                }
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    // 3. Email & Password Signup
    if (loginForm && path.includes("signup.html")) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;
            const fname = document.getElementById("fname").value.trim();
            const lname = document.getElementById("lname").value.trim();
            const appliedReferral = document.getElementById("refcode")?.value.trim().toUpperCase() || null;
            const submitBtn = loginForm.querySelector(".submit-btn");

            if (submitBtn) submitBtn.disabled = true;
            try {
                let result;
                try {
                    const fullName = `${fname} ${lname}`.trim();
                    result = await createUserWithEmailAndPassword(auth, email, password);
                    await updateProfile(result.user, { displayName: fullName });
                } catch (authErr) {
                    showToast("Signup failed: " + formatAuthError(authErr), { type: "error" });
                    return;
                }

                try {
                    const fullName = `${fname} ${lname}`.trim();
                    await syncUserWithBackend(result.user, { displayName: fullName, appliedReferral });
                    window.location.href = buildCompleteProfileUrl();
                } catch (syncErr) {
                    const statusLabel = syncErr?.status ? `HTTP ${syncErr.status}` : (syncErr?.code || "SyncError");
                    showToast(`Profile Sync Error (${statusLabel}): ` + formatAuthError(syncErr), { type: "error" });
                }
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    // 4. Forgot Password
    const forgotForm = document.getElementById("forgot-password-form");
    if (forgotForm && path.includes("forgot-password.html")) {
        forgotForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("email").value.trim();
            const statusEl = document.getElementById("reset-status");
            try {
                await sendPasswordResetEmail(auth, email);
                if (statusEl) {
                    statusEl.textContent = "Password reset link sent! Check your email inbox.";
                    statusEl.style.color = "var(--stx-success-ink)";
                } else {
                    showToast("Password reset link sent to your email!", { type: "success" });
                }
                setTimeout(() => { window.location.href = "login.html"; }, 1800);
            } catch (err) {
                const msg = formatAuthError(err);
                if (statusEl) {
                    statusEl.textContent = msg;
                    statusEl.style.color = "var(--stx-danger-ink)";
                } else {
                    showToast("Reset error: " + msg, { type: "error" });
                }
            }
        });
    }

    // 5. Complete Profile (Phone & Referral)
    const completionForm = document.getElementById("completion-form");
    if (completionForm && path.includes("complete-profile.html")) {
        const fbUser = await waitForAuthUser();
        const cached = getCachedUser();
        if (!fbUser && !cached) {
            window.location.href = "signup.html";
            return;
        }
        const greetingEl = document.getElementById("greeting-name");
        if (greetingEl) {
            greetingEl.textContent = cached?.name || fbUser?.displayName || "Student";
        }

        completionForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const phone = document.getElementById("phone").value.trim();
            const appliedReferral = document.getElementById("refcode")?.value.trim().toUpperCase() || undefined;
            const finishBtn = document.getElementById("finish-btn");
            if (finishBtn) finishBtn.disabled = true;

            try {
                const resp = await apiRequest("/api/auth/profile", {
                    method: "PUT",
                    body: JSON.stringify({ phone, appliedReferral }),
                });
                const updated = resp.data;
                setCachedUser({
                    ...(cached || {}),
                    ...updated,
                    name: updated.displayName || cached?.name,
                    token: fbUser ? await fbUser.getIdToken() : cached?.token,
                });
                const nextDest = updated.role === "admin" || updated.role === "superadmin"
                    ? getRedirectTarget("../../admin-panel/admin-dashboard.html")
                    : getRedirectTarget("dashboard.html");
                window.location.href = nextDest;
            } catch (err) {
                showToast("Could not save profile: " + err.message, { type: "error" });
            } finally {
                if (finishBtn) finishBtn.disabled = false;
            }
        });
    }
});
