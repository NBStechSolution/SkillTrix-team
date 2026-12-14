import { apiRequest } from "./api.js";

export async function getPaymentGatewayConfig() {
    const res = await apiRequest("/api/payments/config", { auth: false });
    return res.data;
}

export async function validateReferralCode(code) {
    return apiRequest(`/api/auth/referral/${encodeURIComponent(code)}`);
}

export async function createCourseOrder(courseId, referralCode) {
    const res = await apiRequest("/api/payments/create-order", {
        method: "POST",
        body: JSON.stringify({ courseId, referralCode: referralCode || undefined }),
    });
    return res.data;
}

export async function verifyCoursePayment(payload) {
    return apiRequest("/api/payments/verify", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}
