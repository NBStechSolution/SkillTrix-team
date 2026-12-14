/**
 * Maps Firebase Auth & backend authentication errors to user-safe messages.
 */

const FIREBASE_ERROR_MESSAGES = {
    "auth/invalid-credential": "Invalid email or password. Please check your credentials and try again.",
    "auth/wrong-password": "Incorrect password. Please try again.",
    "auth/user-not-found": "No account found with this email address.",
    "auth/email-already-in-use": "An account with this email already exists. Try logging in instead.",
    "auth/weak-password": "Password must be at least 6 characters long.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment before trying again.",
    "auth/network-request-failed": "Network error while contacting authentication service. Please check your connection.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled before completing.",
    "auth/popup-blocked": "Popup was blocked by your browser. Please allow popups for this site and try again.",
    "auth/cancelled-popup-request": "Sign-in popup was interrupted. Please click Continue with Google once cleanly.",
    "auth/unauthorized-domain": "This domain is not authorized in Firebase Authentication settings.",
    "auth/account-exists-with-different-credential": "An account already exists with this email using a different sign-in method.",
    "auth/requires-recent-login": "For your security, please verify your current session before changing your password.",
    "auth/id-token-expired": "Your session token expired. Please sign in again.",
    "auth/id-token-revoked": "Your session is no longer active. Please sign in again.",
    "auth/user-disabled": "This account has been disabled. Please contact SkillTrix support.",
    "auth/invalid-token-project": "Authentication project mismatch between client and backend server.",
    "auth/internal-error": "Authentication provider encountered a temporary error. Please try again.",
};

export function requiresReauthentication(error) {
    return error?.code === "auth/requires-recent-login";
}

export function formatAuthError(error, fallback = "Authentication failed. Please try again.") {
    if (!error) return fallback;
    const errCode = error.code || error?.payload?.code;
    if (errCode && FIREBASE_ERROR_MESSAGES[errCode]) {
        return FIREBASE_ERROR_MESSAGES[errCode];
    }
    const payloadMsg = typeof error?.payload?.message === "string" ? error.payload.message.trim() : "";
    if (payloadMsg) return payloadMsg;
    if (typeof error.message === "string" && error.message.trim()) {
        return error.message.replace(/^Firebase:\s*/i, "").replace(/\s*\(auth\/[^)]+\)\.?$/i, "").trim() || fallback;
    }
    return fallback;
}
